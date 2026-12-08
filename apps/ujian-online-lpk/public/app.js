const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

const form = document.getElementById('login-form');
const message = document.getElementById('message');
if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    message.textContent = '';
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Memproses...';
    try {
      const payload = Object.fromEntries(new FormData(form).entries());
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        credentials: 'same-origin'
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Login gagal.');
      window.location.assign('/dashboard');
    } catch (error) {
      message.textContent = error.message || 'Terjadi kesalahan.';
    } finally {
      button.disabled = false;
      button.innerHTML = 'Masuk ke aplikasi <span>→</span>';
    }
  });
}
