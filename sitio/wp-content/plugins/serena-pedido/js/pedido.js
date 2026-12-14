// Pedido por WhatsApp: la lista vive en el navegador (localStorage) y se envía como un mensaje.
// Los datos de la tienda (número, moneda, direcciones) llegan en window.serenaPedido.
(() => {
	const cfg = window.serenaPedido;
	// Una clave por sitio: en GitHub Pages los dos sitios comparten el mismo dominio.
	const clave = 'serena-pedido:' + new URL(cfg.inicio).pathname;

	const leer = () => {
		try {
			return JSON.parse(localStorage.getItem(clave)) || {};
		} catch (e) {
			return {};
		}
	};
	const guardar = (lista) => {
		try {
			localStorage.setItem(clave, JSON.stringify(lista));
		} catch (e) {
			// Sin almacenamiento (navegación privada estricta): la lista dura mientras la página siga abierta.
		}
		pintarContador(lista);
	};

	const precio = (n) => {
		const [ent, dec] = Number(n).toFixed(cfg.decimales).split('.');
		const conMiles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, cfg.miles);
		const numero = dec ? conMiles + cfg.decimal + dec : conMiles;
		return cfg.formato.replace('%1$s', cfg.simbolo).replace('%2$s', numero);
	};
	const total = (lista) => Object.values(lista).reduce((s, p) => s + p.precio * p.cantidad, 0);
	const unidades = (lista) => Object.values(lista).reduce((s, p) => s + p.cantidad, 0);

	const pintarContador = (lista) => {
		const n = unidades(lista);
		document.querySelectorAll('[data-serena-contador]').forEach((c) => {
			c.textContent = n;
			c.hidden = n === 0;
		});
	};

	// Aviso breve al agregar, con enlace al carrito.
	let aviso;
	const avisar = (nombre) => {
		if (!aviso) {
			aviso = document.createElement('div');
			aviso.className = 'serena-pedido-aviso';
			aviso.setAttribute('role', 'status');
			document.body.append(aviso);
		}
		aviso.innerHTML = '';
		const texto = document.createElement('span');
		texto.textContent = `«${nombre}» se agregó al pedido.`;
		const ir = document.createElement('a');
		ir.href = cfg.carrito;
		ir.textContent = 'Ver carrito';
		aviso.append(texto, ir);
		aviso.classList.add('serena-pedido-aviso--visible');
		clearTimeout(aviso.temporizador);
		aviso.temporizador = setTimeout(() => aviso.classList.remove('serena-pedido-aviso--visible'), 4000);
	};

	document.addEventListener('click', (ev) => {
		const boton = ev.target.closest('.serena-agregar');
		if (!boton) return;
		const campo = boton.parentElement.querySelector('.serena-pedido-cantidad input');
		const cantidad = Math.max(1, Math.min(99, parseInt(campo ? campo.value : '1', 10) || 1));
		const { id, nombre, precio: p, url } = boton.dataset;
		const lista = leer();
		lista[id] = { nombre, precio: Number(p), url, cantidad: (lista[id] ? lista[id].cantidad : 0) + cantidad };
		guardar(lista);
		avisar(nombre);
	});

	pintarContador(leer());

	// Página del carrito.
	const caja = document.querySelector('[data-serena-pedido]');
	if (!caja) return;
	const filas = caja.querySelector('[data-serena-filas]');
	const form = caja.querySelector('[data-serena-form]');

	const pintar = () => {
		const lista = leer();
		const vacia = Object.keys(lista).length === 0;
		caja.querySelector('[data-serena-vacio]').hidden = !vacia;
		caja.querySelector('[data-serena-lleno]').hidden = vacia;
		filas.innerHTML = '';
		for (const [id, p] of Object.entries(lista)) {
			const tr = document.createElement('tr');
			tr.innerHTML = `
				<td><a></a><br><small></small></td>
				<td><div class="serena-pedido-paso">
					<button type="button" data-menos aria-label="Uno menos">−</button>
					<span></span>
					<button type="button" data-mas aria-label="Uno más">+</button>
				</div></td>
				<td></td>
				<td><button type="button" class="serena-pedido-quitar" data-quitar aria-label="Quitar">×</button></td>`;
			const enlace = tr.querySelector('a');
			enlace.href = p.url;
			enlace.textContent = p.nombre;
			tr.querySelector('small').textContent = precio(p.precio) + ' c/u';
			tr.querySelector('.serena-pedido-paso span').textContent = p.cantidad;
			tr.children[2].textContent = precio(p.precio * p.cantidad);
			tr.dataset.id = id;
			filas.append(tr);
		}
		caja.querySelector('[data-serena-total]').textContent = precio(total(lista));
	};

	filas.addEventListener('click', (ev) => {
		const tr = ev.target.closest('tr');
		if (!tr) return;
		const lista = leer();
		const p = lista[tr.dataset.id];
		if (ev.target.closest('[data-mas]')) p.cantidad = Math.min(99, p.cantidad + 1);
		else if (ev.target.closest('[data-menos]')) p.cantidad -= 1;
		else if (ev.target.closest('[data-quitar]')) p.cantidad = 0;
		else return;
		if (p.cantidad <= 0) delete lista[tr.dataset.id];
		guardar(lista);
		pintar();
	});

	caja.querySelector('[data-serena-vaciar]').addEventListener('click', () => {
		guardar({});
		pintar();
	});

	form.addEventListener('submit', (ev) => {
		ev.preventDefault();
		const lista = leer();
		const d = Object.fromEntries(new FormData(form));
		const hoy = new Date();
		const numero = [hoy.getFullYear() % 100, hoy.getMonth() + 1, hoy.getDate()]
			.map((x) => String(x).padStart(2, '0')).join('') + '-' + String(Math.floor(Math.random() * 9000) + 1000);
		const lineas = [
			'Hola, quiero hacer este pedido en Serena Criss:',
			`Pedido #${numero}`,
			'',
			...Object.values(lista).map((p) => `• ${p.cantidad} × ${p.nombre} — ${precio(p.precio * p.cantidad)}`),
			'',
			`Total: ${precio(total(lista))}`,
			'',
			`Nombre: ${d.nombre}`,
			`Ciudad: ${d.ciudad}`,
		];
		if (d.fecha) lineas.push(`Fecha en que se necesita: ${d.fecha.split('-').reverse().join('/')}`);
		if (d.notas.trim()) lineas.push(`Notas: ${d.notas.trim()}`);
		const texto = encodeURIComponent(lineas.join('\n'));
		window.open(`https://wa.me/${cfg.whatsapp}?text=${texto}`, '_blank', 'noopener');
	});

	pintar();
})();
