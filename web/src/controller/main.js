import('./start.js').catch(error => {
    console.error(error);
    document.getElementById('msg').textContent =
        'Oyun yüklenemedi. Yerelde HTTP sunucusunu başlatın veya sayfayı yenileyin.';
});
