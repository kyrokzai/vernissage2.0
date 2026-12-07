/* VERNISSAGE — квиз «Рассчитать стоимость» на другом сайте (Tilda).
   Подключение (блок T123 «HTML-код»):  <script src="https://vernissage.kz/quiz-embed.js" defer></script>
   Кнопкам Tilda поставить ссылку #vn-quiz (или #quiz). Казахская страница: <html lang="kk"> или data-lang="kk" у тега script.
   Квиз открывается поверх страницы во фрейме с сайта VERNISSAGE; личные данные в адрес не попадают. */
(function () {
  var me = document.currentScript; if (!me) return;
  var origin = new URL(me.src).origin, lang = me.getAttribute('data-lang') || (document.documentElement.lang === 'kk' ? 'kk' : 'ru');
  var src = origin + '/' + (lang === 'kk' ? 'kk/' : '') + 'quiz/?embed=1', frame = null, overflow = '';
  function close() { if (!frame) return; frame.remove(); frame = null; document.documentElement.style.overflow = overflow; }
  function open() {
    if (frame) return;
    frame = document.createElement('iframe');
    frame.src = src; frame.title = lang === 'kk' ? 'Құнын есептеу' : 'Расчёт стоимости';
    frame.setAttribute('allow', 'clipboard-write');
    frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:transparent;color-scheme:normal';
    frame.allowTransparency = true;
    overflow = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(frame);
  }
  addEventListener('message', function (e) { if (e.origin === origin && e.data && e.data.type === 'vn-quiz-close') close(); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href$="#vn-quiz"], a[href$="#quiz"], [data-vn-quiz]');
    if (!a) return; e.preventDefault(); e.stopPropagation(); open();
  }, true);
  if (/^#(vn-)?quiz$/.test(location.hash)) open();
})();
