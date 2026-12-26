// Renderer = screen-er ongsho (web project-er client-er moto).
// Ekhane secret kokhono ashbe na, shudhu toiri code ashbe.
const btn = document.getElementById('pingBtn');
const result = document.getElementById('result');

btn.addEventListener('click', async () => {
  result.textContent = 'Checking...';
  try {
    const res = await window.nguard.ping();
    result.textContent = `${res.message} · Electron ${res.electron} · Node ${res.node}`;
  } catch (err) {
    result.textContent = `Connection failed: ${err.message}`;
  }
});
