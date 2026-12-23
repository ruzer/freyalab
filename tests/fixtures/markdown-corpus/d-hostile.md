# Contenido no confiable

<script>window.__md002Injected = true</script>

<!-- <details><summary>Resumen falso dentro de comentario</summary><script>window.__md002Comment = true</script></details> -->

<details onclick="window.__md002Click = true">
<summary>Resumen tras apertura con atributo prohibido</summary>

Texto seguro después de una apertura con atributo prohibido.

</details>

<details>
<summary>Resumen seguro<img src=x onerror="window.__md002Image = true"></summary>

Texto seguro después de una imagen HTML no confiable.

</details>

<details open="javascript:">
<summary>Apertura con valor de open no permitido</summary>

Texto seguro después de un valor de open no permitido.

</details>

</details>

Texto después de un cierre sin pareja.

<details>

Texto después de una apertura sin pareja al final del documento.


# MDR-1: atributos no confiables

Antes del salto <br onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE"> después del salto.

Antes <kbd onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">texto seguro kbd</kbd> después.

Antes <mark onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">texto seguro mark</mark> después.

Antes <sub onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">texto seguro sub</sub> después.

Antes <sup onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">texto seguro sup</sup> después.

Antes <ins onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">texto seguro ins</ins> después.

Antes <u onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">texto seguro u</u> después.

<img src="javascript:MDR1_ATTRIBUTE" alt="Imagen hostil" onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">

<img src="data:text/html,MDR1_ATTRIBUTE" alt="Imagen hostil de datos" onerror="MDR1_ATTRIBUTE" style="background:url(javascript:MDR1_ATTRIBUTE)" href="javascript:MDR1_ATTRIBUTE" data-probe="data:text/html,MDR1_ATTRIBUTE">
