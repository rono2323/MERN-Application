# MERN DevOps Practice

A small full-stack MERN app built to practice the DevOps side: containers, multi-service
orchestration, a reverse proxy, and deployment to AWS EC2 on Linux.

```
Internet :80
     │
┌────▼─────┐   /api/*   ┌───────────┐        ┌─────────┐
│  nginx   │──────────▶│  backend  │───────▶│  mongo  │
│ (proxy)  │            │ Express   │        │ MongoDB │
└────┬─────┘            └───────────┘        └─────────┘
     │ /*                 frontend-net        backend-net
┌────▼──────┐              (internal only, no published ports)
│ frontend  │
│ React→    │
│ static    │
└───────────┘
```

| Service  | Image / base            | Purpose                                  | Published port |
|----------|-------------------------|------------------------------------------|----------------|
| nginx    | nginx:1.27-alpine       | Reverse proxy, the only public entry     | 80             |
| frontend | node build → nginx      | Serves the compiled React app            | none           |
| backend  | node:20-alpine          | REST API (`/api/items`, `/api/health`)   | none           |
| mongo    | mongo:7                 | Persistent data in the `mongo-data` volume | none         |

## Project layout

```
mern-devops-practice/
├── docker-compose.yml        # Orchestrates all four services
├── .env.example              # Copy to .env (HTTP_PORT)
├── nginx/nginx.conf          # Reverse proxy routing rules
├── backend/                  # Express + Mongoose API
│   ├── Dockerfile
│   └── src/ (server.js, routes/, models/)
└── frontend/                 # React + Vite
    ├── Dockerfile            # Multi-stage: build, then serve with nginx
    ├── nginx.conf            # SPA config inside the frontend container
    └── src/ (App.jsx, api.js, ...)
```

## 1. Run locally with Docker

Requirements: Docker Engine with the Compose plugin (`docker compose version`).

```bash
cd mern-devops-practice
cp .env.example .env            # optional: change HTTP_PORT if 80 is busy
docker compose up -d --build
docker compose ps               # all services should show "healthy"/"running"
```

Open <http://localhost> (or `http://localhost:<HTTP_PORT>`), add a few items, and check:

```bash
curl http://localhost/nginx-health        # proxy is up
curl http://localhost/api/health          # {"status":"ok","db":"connected",...}
curl http://localhost/api/items
```

Stop everything (data is kept in the volume):

```bash
docker compose down            # add -v to also delete the MongoDB volume
```

### Local development without Docker (optional)

```bash
# Terminal 1: MongoDB (Docker is easiest)
docker run -d --name mongo-dev -p 27017:27017 mongo:7

# Terminal 2: backend
cd backend && npm install && npm run dev

# Terminal 3: frontend (Vite proxies /api to localhost:5000)
cd frontend && npm install && npm run dev     # http://localhost:3000
```

## 2. Deploy to AWS EC2

### 2.1 Launch the instance

1. EC2 → **Launch instance** → Ubuntu Server 24.04 LTS, `t2.micro` or `t3.micro` (free tier eligible).
2. Create or select a key pair (`.pem`) and keep it safe.
3. Security group inbound rules:

   | Type | Port | Source            | Why                           |
   |------|------|-------------------|-------------------------------|
   | SSH  | 22   | **My IP**         | Admin access                  |
   | HTTP | 80   | 0.0.0.0/0         | Public website                |

   Do **not** open 27017 (MongoDB) or 5000 (backend). They are internal only.

4. Optionally allocate an Elastic IP so the public address survives restarts.

### 2.2 Install Docker on the server

```bash
ssh -i your-key.pem ubuntu@<EC2_PUBLIC_IP>

sudo apt update && sudo apt upgrade -y
sudo apt install -y docker.io docker-compose-v2 git
sudo systemctl enable --now docker
sudo usermod -aG docker ubuntu     # run docker without sudo
exit && ssh -i your-key.pem ubuntu@<EC2_PUBLIC_IP>   # re-login to apply the group

docker version
docker compose version
```

> On Ubuntu 22.04 `docker-compose-v2` is not in the default repo; install
> `docker-compose-plugin` from Docker's official apt repository instead.

### 2.3 Add swap (recommended on 1 GB RAM instances)

Building images and running MongoDB can exhaust memory on `t2.micro`.

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

### 2.4 Get the code and start it

Push the project to a Git repository (for example GitHub), then on the server:

```bash
git clone <your-repo-url> mern-devops-practice
cd mern-devops-practice
cp .env.example .env
docker compose up -d --build
```

Visit `http://<EC2_PUBLIC_IP>` in your browser.

### 2.5 Update a deployment

```bash
cd ~/mern-devops-practice
git pull
docker compose up -d --build     # rebuilds only changed images
docker image prune -f            # remove old, dangling images
```

## 3. Linux administration and troubleshooting

### Service management

```bash
sudo systemctl status docker          # Docker daemon running?
sudo systemctl restart docker         # restart the engine (containers with restart policy come back)
sudo journalctl -u docker --since "1 hour ago"   # daemon logs
```

### Container status and logs

```bash
docker compose ps                     # state and health of each service
docker compose logs -f                # follow all logs
docker compose logs -f backend        # follow one service
docker compose logs --tail=100 nginx
docker inspect --format='{{json .State.Health}}' mern-backend   # healthcheck history
```

### Common problems

| Symptom | Where to look | Likely cause / fix |
|---------|---------------|--------------------|
| Site unreachable from browser | `docker compose ps`, Security Group | Port 80 not open, or nginx container down |
| `502 Bad Gateway` | `docker compose logs nginx`, `docker compose ps backend` | Backend crashed or not healthy yet |
| Backend logs `MongoDB connection attempt failed` | `docker compose logs mongo` | Mongo still starting (retries automatically) or volume issue |
| `database: disconnected` in `/api/health` | `docker compose logs backend mongo` | Check `MONGO_URI` host is `mongo` |
| Container restart loop | `docker compose logs --tail=200 <service>` | Application error; read the first stack trace |
| Disk full | `df -h`, `docker system df` | Clean old images: `docker image prune -a`, check the logs |
| Build killed / out of memory | `free -h`, `dmesg \| tail` | Add swap (section 2.3) |

Useful inspection commands:

```bash
docker exec -it mern-backend sh                    # shell inside the backend container
docker exec mern-mongo mongosh --quiet --eval 'db.adminCommand("ping")'
docker exec mern-backend wget -qO- http://localhost:5000/api/health
docker network inspect mern-devops-practice_backend-net
docker volume ls
```

### Monitoring

```bash
docker stats                          # live CPU / memory / network per container
htop                                  # host-level view (sudo apt install -y htop)
df -h && free -h                      # disk and memory
```

Application logs are written as JSON files by Docker, capped at 10 MB × 3 files per service
(see `logging:` in `docker-compose.yml`).

## 4. Ideas to extend the practice

- **Security:** enable MongoDB authentication (`MONGO_INITDB_ROOT_USERNAME` / `PASSWORD`), move secrets to `.env` on the server, and add HTTPS with Let's Encrypt (Certbot on the Nginx container or host).
- **CI/CD:** a GitHub Actions workflow that builds the images, pushes them to Docker Hub or ECR, then SSHes into EC2 and runs `docker compose pull && docker compose up -d`.
- **Infrastructure as Code:** describe the EC2 instance and security group with Terraform.
- **Monitoring:** add Prometheus + Grafana containers, or ship logs to CloudWatch with the awslogs driver.
- **Backups:** schedule `mongodump` from the mongo container to S3.
