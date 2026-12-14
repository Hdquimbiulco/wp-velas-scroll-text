# Serena Criss — wp-velas-scroll-text

Tienda en tono rosado con la escena de scroll en la portada y pedido por WhatsApp (variante B). Copia fija del sitio WordPress local, publicada en GitHub Pages:
https://hdquimbiulco.github.io/wp-velas-scroll-text/

Versión con pedido por WhatsApp: no hay carrito de compra ni pago. «Agregar al pedido» guarda los
productos en el navegador; la página «Carrito» muestra la lista y el total y abre WhatsApp con el
pedido ya escrito. La versión anterior, con el carrito de WooCommerce, está en
`wordpress-velas-scroll`.

## Qué funciona y qué no

GitHub Pages sólo entrega archivos; no ejecuta PHP. El pedido por WhatsApp funciona porque todo
ocurre en el navegador. El formulario de reseñas de los productos no funciona. Los precios son de
prueba.

## Cómo actualizarla

El contenido se cambia en el WordPress local (repositorio `sitio-wordpress-cliente`, puerto
8082) y se vuelve a exportar desde la raíz de ese repositorio:

```bash
scripts/velas/exportar-estatico.sh http://localhost:8082 \
  https://hdquimbiulco.github.io/wp-velas-scroll-text wp-velas-scroll-text/sitio
```

Después, un commit y un push a `main` en esta carpeta: el flujo
`.github/workflows/pages.yml` publica la carpeta `sitio/`.
