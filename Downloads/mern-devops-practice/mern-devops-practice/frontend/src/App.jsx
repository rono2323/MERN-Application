import { useEffect, useState } from 'react';
import { getHealth, getItems, createItem, deleteItem } from './api.js';

export default function App() {
  const [items, setItems] = useState([]);
  const [title, setTitle] = useState('');
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadItems() {
    try {
      setItems(await getItems());
      setError('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadItems();
    getHealth()
      .then(setHealth)
      .catch(() => setHealth({ status: 'down', db: 'unreachable' }));
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await createItem(title.trim());
      setTitle('');
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(id) {
    try {
      await deleteItem(id);
      await loadItems();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <main className="container">
      <header>
        <h1>MERN DevOps Practice</h1>
        <p className="status">
          API: <span className={health?.status === 'ok' ? 'ok' : 'bad'}>{health?.status ?? 'checking...'}</span>
          {' · '}
          Database: <span className={health?.db === 'connected' ? 'ok' : 'bad'}>{health?.db ?? 'checking...'}</span>
        </p>
      </header>

      <form onSubmit={handleAdd} className="add-form">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What do you want to practice?"
          maxLength={200}
        />
        <button type="submit">Add</button>
      </form>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <p>Loading...</p>
      ) : items.length === 0 ? (
        <p className="muted">No items yet. Add one above.</p>
      ) : (
        <ul className="items">
          {items.map((item) => (
            <li key={item._id}>
              <span>{item.title}</span>
              <button className="delete" onClick={() => handleDelete(item._id)} aria-label="Delete item">
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
