# Prueba de tinta

Página para comparar, en el iPad con el Apple Pencil, tres maneras de dibujar la tinta del Cuaderno:

- **A · La de ahora**: la tinta de la versión 1.2.2 del Cuaderno, copiada tal cual.
- **B · Nueva**: la misma pluma y el mismo bolígrafo, con el recorrido dibujado en curvas suaves
  (Bézier cúbicas ajustadas a los puntos del Pencil, como en los programas de dibujo).
- **C · Nueva fina**: las mismas curvas de B, con el grosor según la presión y las puntas finas.

## Qué cambia en la v2

- **Borde suave.** B y C pintan cada trazo como una sola figura (su silueta). La tinta de hoy lo
  pinta con cientos de cápsulas encimadas. En el lienzo acelerado de Safari, donde las figuras se
  enciman, el borde suavizado se pierde y queda duro y escalonado. Por eso se ve pixelado, sobre
  todo en las curvas. La página mide esto en cada iPad. Si allí pasa, la tinta nueva se engruesa
  ¼ de píxel para que pese igual a la vista.
- **Muestras repetidas.** Safari a veces vuelve a entregar muestras del Pencil que ya habían llegado
  (error 316105 de WebKit), con la misma hora. Antes la tinta hacía un rulito; ahora no se usan.
- **Medios píxeles.** Desde iPadOS 26.2 la posición llega en medios píxeles: ya no es un número
  entero, pero tampoco es exacta. La página reconoce esa rejilla y las curvas la tienen en cuenta.
- **Lupa.** La suavidad sigue el zoom con que se escribió cada trazo. Con la lupa, la tinta sigue
  al Pencil igual de cerca que sin ella, y el trazo no cambia de forma al alejarse.
- **Predicción.** Si Safari adelanta la punta en una dirección muy distinta (más de 40°), no se usa.

Abajo muestra cómo entrega Safari el Pencil: cuántos puntos por segundo, cuántos repetidos, si la
posición llega en píxeles enteros, medios o con decimales, y cuánto borde suavizado deja la tinta
de hoy comparada con la nueva. «Copiar datos» copia ese resumen y los últimos trazos escritos en
esta página (puntos, tiempos y presión), para analizarlos.

**No guarda ni envía nada.** No tiene datos, no usa el almacenamiento del navegador y su política de
seguridad bloquea cualquier conexión (`connect-src 'none'`). Lo que se escribe aquí se borra al
cerrar la pestaña. No toca el Cuaderno ni sus datos.

Ideas de las curvas: Philip J. Schneider, «An Algorithm for Automatically Fitting Digitized Curves»
(Graphics Gems, 1990). Silueta de una sola pieza: como la arma Skia para los trazos. Código propio,
sin librerías.
