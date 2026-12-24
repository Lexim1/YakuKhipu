# Medición de carga · YK-D10

## Qué se midió

Peso y tiempo de los **recursos del portal** (HTML, JS, CSS, fuentes e imágenes). El tiempo de la API se mide aparte: en esta prueba la API responde simulada al instante, para que su demora no se mezcle con la de los recursos.

- **Perfil de red:** «Red limitada simulada»: 1,6 Mb/s de bajada, 0,75 Mb/s de subida y 150 ms de latencia (antes se llamaba «4G lento», nombre que no corresponde a un perfil estándar).
- **Dispositivo:** celular 390 × 844, sin caché.
- **Corridas:** 3 por página; se informa la mediana.
- **Script:** `scripts/medir-carga.mjs` (cómo usarlo está al inicio del archivo).

## Cambio

Las 14 imágenes de Yaku (`src/assets/gota`) pasan de PNG a WebP con el mismo tamaño en píxeles (calidad 85, transparencia 90). Total: 974 KB → 179 KB (82 % menos). A la vista no hay diferencia.

## Resultado

| Página | Imágenes antes | Imágenes después | Elemento principal antes | después | Todo visible antes | después |
|---|---|---|---|---|---|---|
| Portada pública | 442 KB | 88 KB | 3,8 s | 1,8 s | 3,9 s | 2,1 s |
| Te toca actuar | 168 KB | 32 KB | 1,3 s | 1,3 s | 2,5 s | 1,8 s |

«Elemento principal» es el LCP (Largest Contentful Paint). «Todo visible» es cuando termina de llegar el último recurso. El JavaScript (143 KB comprimido) y el CSS (22 KB) no cambian en este PR.

## Meta propuesta (por acordar con el equipo)

Con la red limitada simulada, en celular:

- Elemento principal (LCP) en 2,5 s o menos en la portada y en «Te toca actuar» (umbral «bueno» de Core Web Vitals). Hoy: 1,8 s y 1,3 s.
- Imágenes de una página: 150 KB o menos. Hoy: 88 KB y 32 KB.

## Pendiente

- Medir el tiempo de la API en QA (onrender) por separado, con el servidor ya despierto.
