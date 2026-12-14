// =============================================================================
// VIDEOS A LA VISTA
// -----------------------------------------------------------------------------
// Bloques de video con la clase «serena-a-la-vista»: se reproducen cuando al menos la
// mitad del video está en pantalla y se detienen al salir (como los videos de los
// sitios de Truvec). Van silenciados: los navegadores sólo arrancan solos un video
// sin sonido.
//
// Todo arranque pasa por reproducir(video), tomado del patrón «videos que siempre se
// mueven, con aviso cuando no pueden»:
// - Si el navegador no deja arrancar (por ejemplo, un iPhone en ahorro de batería),
//   aparece el botón «Reproducir video» y el video arranca con el primer toque, clic o
//   tecla en cualquier parte (el scroll no cuenta como permiso).
// - Si el archivo no carga, el botón dice «Reintentar» y debajo va una nota corta.
// - «Reducir movimiento» no detiene estos videos.
// =============================================================================
(function () {
	const NOTA_FALLA = 'El video no cargó. Puede deberse a la conexión o a un bloqueador de anuncios.';
	const pendientes = new Set();
	const avisos = new WeakMap();
	const vigilados = new WeakSet();
	const aLaVista = new WeakSet();

	const avisar = (video, texto) => {
		let aviso = avisos.get(video);
		if (!aviso && texto) {
			aviso = document.createElement('div');
			aviso.className = 'serena-video-aviso';
			aviso.innerHTML = '<button type="button"></button><p></p>';
			aviso.querySelector('button').addEventListener('click', () => reproducir(video));
			video.addEventListener('playing', () => { aviso.hidden = true; });
			video.after(aviso);
			avisos.set(video, aviso);
		}
		if (!aviso) return;
		aviso.hidden = !texto;
		if (!texto) return;
		aviso.querySelector('button').textContent = texto;
		const nota = aviso.querySelector('p');
		nota.textContent = NOTA_FALLA;
		nota.hidden = texto !== 'Reintentar';
	};

	const fallo = (video, motivo) => {
		console.warn(`No se pudo reproducir ${video.currentSrc || 'el video'}:`, motivo);
		pendientes.add(video);
		if (!video.paused) video.pause();
		avisar(video, motivo === 'NotAllowedError' ? 'Reproducir video' : 'Reintentar');
	};

	const vigilar = (video) => {
		if (vigilados.has(video)) return;
		vigilados.add(video);
		video.addEventListener('error', () => fallo(video, 'el archivo no cargó'));
	};

	function reproducir(video) {
		vigilar(video);
		if (video.error || video.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) video.load();
		return video.play()
			.then(() => { pendientes.delete(video); avisar(video, null); })
			.catch((error) => {
				if (error.name === 'AbortError') return;   // una pausa llegó antes del arranque
				fallo(video, error.name);
			});
	}

	// Primer gesto en la página: arranca los pendientes que están a la vista.
	const desbloquear = () => pendientes.forEach((video) => { if (aLaVista.has(video)) reproducir(video); });
	['click', 'touchend', 'keydown'].forEach((tipo) => addEventListener(tipo, desbloquear, { capture: true, passive: true }));

	const observador = new IntersectionObserver((entradas) => {
		entradas.forEach(({ target: video, intersectionRatio }) => {
			if (intersectionRatio >= 0.5) {
				aLaVista.add(video);
				reproducir(video);
			} else {
				aLaVista.delete(video);
				video.pause();
			}
		});
	}, { threshold: [0, 0.5] });

	document.querySelectorAll('.serena-a-la-vista video').forEach((video) => {
		video.muted = true;   // por si el bloque se guardó sin «silenciado»
		observador.observe(video);
	});
})();
