// =============================================================================
// ESCENA DE LA PORTADA: video atado al scroll
// -----------------------------------------------------------------------------
// El video no se reproduce: se cortó en fotos (fotogramas/portada/f001.webp …) y un
// <canvas> dibuja la que corresponde al avance del scroll. GSAP ScrollTrigger fija la
// sección mientras dura el recorrido y mide ese avance.
//
// Viene de secuencia.js y main.js de los sitios de tejas (guía de sitios con 3D scroll),
// con los ajustes para celular que se conservaron allí:
// - A: menos pantallas de scroll (data-pantallas-movil) y scrub: true en celular.
// - B: ventana de 6 fotogramas decodificados en celular (24 en computadora).
// - C: no redimensionar el canvas si no cambió de tamaño (la barra del navegador del
//   celular dispara resize y redimensionar borra el dibujo).
// - paso 2 en celular: se descarga uno de cada dos fotogramas.
// Un solo escritor: la timeline es la única que cambia los textos y el fotograma.
// =============================================================================
(function () {
	const escena = document.querySelector('.serena-escena');
	if (!escena || !window.gsap || !window.ScrollTrigger) return;
	gsap.registerPlugin(ScrollTrigger);

	const celular = innerWidth < 782;
	const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const VENTANA = celular ? 6 : 24;   // fotogramas decodificados hacia cada lado del actual
	const SIMULTANEOS = 6;              // decodificaciones a la vez, como máximo
	const carpeta = escena.dataset.fotogramas;
	const total = Number(escena.dataset.total);
	const paso = celular ? 2 : 1;
	const canvas = escena.querySelector('canvas');
	const textos = [...escena.querySelectorAll('.serena-escena-texto')];

	// Con «reducir movimiento» no se fija la escena: queda el primer fotograma y los
	// textos uno debajo de otro (la clase lo resuelve en CSS).
	if (quieto) {
		escena.classList.add('serena-escena--quieta');
		return;
	}

	// ---------------------------------------------------------------------------
	// Secuencia: descarga comprimida y ventana de decodificación
	// ---------------------------------------------------------------------------
	function cargarFotogramas() {
		const pedidos = [];
		for (let i = 1; i <= total; i += paso) {
			pedidos.push(fetch(`${carpeta}f${String(i).padStart(3, '0')}.webp`).then((r) => r.blob()));
		}
		return Promise.all(pedidos);
	}

	async function crearSecuencia(blobs) {
		const ctx = canvas.getContext('2d', { alpha: false });
		const listos = new Map();
		const enCurso = new Set();
		let objetivo = 0;
		let dibujado = -1;

		function cercano(k) {
			for (let d = 0; d <= VENTANA; d += 1) {
				if (listos.has(k - d)) return k - d;
				if (listos.has(k + d)) return k + d;
			}
			return -1;
		}
		// Escala tipo object-fit: cover y centra.
		function dibujar() {
			const k = cercano(objetivo);
			if (k < 0 || k === dibujado) return;
			dibujado = k;
			const img = listos.get(k);
			const escala = Math.max(canvas.width / img.width, canvas.height / img.height);
			const w = img.width * escala;
			const h = img.height * escala;
			ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
		}
		function liberarLejanos() {
			listos.forEach((img, i) => {
				if (Math.abs(i - objetivo) > VENTANA * 1.5) {
					img.close();
					listos.delete(i);
				}
			});
		}
		function decodificar(i) {
			enCurso.add(i);
			return createImageBitmap(blobs[i]).then((img) => {
				enCurso.delete(i);
				listos.set(i, img);
				dibujar();
				adelantar();
			});
		}
		function adelantar() {
			for (let d = 0; d <= VENTANA && enCurso.size < SIMULTANEOS; d += 1) {
				for (const i of [objetivo + d, objetivo - d]) {
					if (i >= 0 && i < blobs.length && !listos.has(i) && !enCurso.has(i) && enCurso.size < SIMULTANEOS) {
						decodificar(i);
					}
				}
			}
		}
		function ajustarTamano() {
			const dpr = Math.min(devicePixelRatio, 1.5);
			const ancho = Math.round(canvas.clientWidth * dpr);
			const alto = Math.round(canvas.clientHeight * dpr);
			if (ancho === canvas.width && alto === canvas.height) return;
			canvas.width = ancho;
			canvas.height = alto;
			ctx.imageSmoothingQuality = 'high';
			dibujado = -1;
			dibujar();
		}
		addEventListener('resize', ajustarTamano);

		await decodificar(0);
		ajustarTamano();

		return {
			mostrar(p) {
				objetivo = Math.round(p * (blobs.length - 1));
				liberarLejanos();
				adelantar();
				dibujar();
			},
			liberar() {
				listos.forEach((img, i) => {
					if (i !== dibujado) {
						img.close();
						listos.delete(i);
					}
				});
			},
		};
	}

	// ---------------------------------------------------------------------------
	// Timeline: fija la sección y reparte el recorrido entre fotogramas y textos
	// ---------------------------------------------------------------------------
	let secuencia = null;
	let avance = 0;

	const tl = gsap.timeline({
		defaults: { ease: 'none', duration: 0.04 },
		onUpdate: () => {
			avance = tl.progress();
			if (secuencia) secuencia.mostrar(avance);
		},
		scrollTrigger: {
			trigger: escena,
			start: 'top top',
			end: `+=${(celular ? escena.dataset.pantallasMovil : escena.dataset.pantallas) * 100}%`,
			pin: true,
			scrub: celular ? true : 0.35,
			onToggle: ({ isActive }) => { if (!isActive && secuencia) secuencia.liberar(); },
		},
	});

	// Cada texto aparece al inicio de su tramo y se va al final (el primero ya está
	// visible al llegar; el último se queda hasta el final).
	textos.forEach((el, n) => {
		const [inicio, fin] = el.dataset.tramo.split(',').map(Number);
		if (n > 0) {
			gsap.set(el, { autoAlpha: 0, y: 24 });
			tl.to(el, { autoAlpha: 1, y: 0 }, inicio);
		}
		if (fin < 1) tl.to(el, { autoAlpha: 0, y: -24 }, fin - 0.04);
	});
	tl.to(escena.querySelector('.serena-escena-pista'), { autoAlpha: 0 }, 0.02);
	tl.set({}, {}, 1);   // duración exacta 1: la posición de la timeline es el avance del scroll

	cargarFotogramas()
		.then(crearSecuencia)
		.then((s) => {
			secuencia = s;
			secuencia.mostrar(avance);
		})
		.catch((e) => console.warn('No se pudieron cargar los fotogramas de la escena:', e));

	// Las imágenes de más abajo cambian el alto de la página al cargar.
	addEventListener('load', () => ScrollTrigger.refresh());
})();
