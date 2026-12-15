(() => {
  const button = document.getElementById('copy-inquiry');
  const message = document.getElementById('copy-message');
  const fallback = document.getElementById('copy-fallback');
  button.hidden = false;
  button.addEventListener('click', async () => {
    const lines = ['您好，请确认以下整车运输方案及报价。'];
    for (const label of document.querySelectorAll('.inquiry-fields label')) {
      const value = label.querySelector('input,select,textarea').value.trim();
      lines.push(label.firstChild.textContent + '：' + (value || '待确认'));
    }
    const text = lines.join('\n');
    fallback.hidden = true;
    try {
      await navigator.clipboard.writeText(text);
      message.textContent = '已复制。请粘贴给微信客服，确认后再发送。';
    } catch {
      fallback.value = text;
      fallback.hidden = false;
      fallback.select();
      message.textContent = '浏览器未允许自动复制，请手动复制下方内容。';
    }
  });
})();
