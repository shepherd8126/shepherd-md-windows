// The colours before the first paint. A file of its own, because the page runs no script that is written into it.
// The engine writes the kept theme into <body>. It used to be asked of localStorage, and the first question to that can stand still
// for seconds in a browser that has just started, with nothing on the screen. An engine that says nothing is asked the old way.
(function () { var t = document.body.getAttribute('data-pref') || localStorage.getItem('smd-theme-boot') || 'auto'; if (t === 'auto') t = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'claude' : 'light'; document.body.setAttribute('data-theme', t); })();
