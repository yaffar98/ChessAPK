# ♔ Modern Chess APK (Android) ♚

Versión nativa para Android (`.apk`) **mejorada al 100%** basada en [ChessAPP](https://github.com/yaffar98/ChessAPP), lista para instalar directamente en tu teléfono.

## 📲 Cómo instalar en tu teléfono Android

1. Descarga el APK firmado directamente aquí: **[ChessAPK-v1.0.0.apk](https://github.com/yaffar98/ChessAPK/raw/main/releases/ChessAPK-v1.0.0.apk)** (o desde la carpeta `releases/` / pestaña **[Releases](https://github.com/yaffar98/ChessAPK/releases)**).
2. Abre el archivo descargado en tu teléfono Android; si lo solicita, habilita **"Instalar apps desconocidas"** para tu navegador o gestor de archivos.
3. Pulsa **Instalar** y disfruta de **Modern Chess**.

## ✨ Mejoras incluidas en ChessAPK

- 📱 **Interfaz 100% adaptada a móvil (vertical y horizontal):** Tablero cuadrado optimizado para pantallas táctiles, paneles de jugador arriba/abajo, historial deslizable y barra de controles táctiles.
- ✈️ **Funciona 100% sin conexión (Offline):** Las 12 piezas SVG y librerías están empaquetadas dentro del APK para jugar Local y vs IA sin internet.
- ⏱️ **Relojes de ajedrez reales:** Control de tiempo configurable (`Sin reloj`, `3`, `5`, `10` o `15 min`), aviso visual por poco tiempo (< 30s) y derrota automática por tiempo agotado.
- 🤖 **IA mejorada (Minimax + Alpha-Beta + Tablas Posicionales):** 3 niveles (Fácil, Medio y Difícil) con ordenamiento de capturas, evaluación posicional (Piece-Square Tables) e indicador `IA pensando...`.
- 🎨 **4 temas de tablero:** Verde Clásico, Madera Nogal, Océano Azul y Pizarra Oscura (se guarda tu preferencia).
- 🔊 **Efectos de sonido y vibración háptica:** Sonidos sintetizados (movimiento, captura, enroque, jaque, promoción y fin de partida) con botón de silencio + vibración nativa de Android.
- 🔄 **Voltear tablero y Deshacer inteligente:** Voltea el tablero en cualquier momento con coordenadas (`a–h`, `1–8`) siempre correctas y deshaz jugadas completas contra la IA.
- 🌐 **Multijugador Online (PeerJS):** Crea o únete a una partida por ID con copiado nativo al portapapeles de Android y sincronización corregida de promociones de peón.
- ♟️ **Reglas completas de ajedrez:** Enroque corto/largo, captura al paso (*en passant*), promoción de peón con iconos SVG del color activo, jaque mate, ahogado, tablas por material insuficiente y regla de 50 movimientos.
- 🔙 **Navegación nativa con botón Atrás:** Vuelve al menú desde una partida o confirma salida con doble toque.

## 🛠️ Compilar desde el código fuente

Requisitos: **JDK 17+ / 21**, **Android SDK (API 35)** y **Gradle 8.8**.

```bash
# Compilar APK Debug
gradle assembleDebug

# Compilar APK Release (firmado)
gradle assembleRelease
```

El APK generado se encuentra en `app/build/outputs/apk/release/`.
