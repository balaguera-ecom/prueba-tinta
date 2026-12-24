# Prueba de tinta

Página para comparar, en el iPad con el Apple Pencil, tres maneras de dibujar la tinta del Cuaderno:

- **A · La de ahora**: la tinta de la versión 1.2.2 del Cuaderno, copiada tal cual.
- **B · Curvas lisas**: la misma pluma y el mismo bolígrafo, pero el recorrido se dibuja con curvas
  suaves (Bézier cúbicas ajustadas a los puntos del Pencil, como en los programas de dibujo).
- **C · Trazo de pluma**: las mismas curvas de B, con el grosor según la presión y las puntas finas.

Abajo muestra cómo entrega Safari el Pencil (cuántos puntos por segundo, si llegan agrupados o con
predicción, si la posición llega en píxeles enteros o con decimales, etc.).

**No guarda ni envía nada.** No tiene datos, no usa el almacenamiento del navegador y su política de
seguridad bloquea cualquier conexión (`connect-src 'none'`). Lo que se escribe aquí se borra al
cerrar la pestaña. No toca el Cuaderno ni sus datos.

Ideas de las curvas: Philip J. Schneider, «An Algorithm for Automatically Fitting Digitized Curves»
(Graphics Gems, 1990). Código propio, sin librerías.
