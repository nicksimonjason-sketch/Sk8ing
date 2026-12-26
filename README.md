# Sk8ing

App Android com os picos de skate de Salvador, 29 manobras passo a passo, 15 videoaulas e registro de sessões, manobras e metas.

- **Instalar:** baixe `Sk8ing.apk` no celular (Android 8 ou mais novo) e abra o arquivo.
- **Online:** vídeos do YouTube dentro do app, Instagram e Sikana em navegador interno, busca de vídeos, mapa dos picos e previsão do tempo de sábado (Open-Meteo).
- **Offline:** textos, passo a passo e registros. Os registros ficam só no celular; use Backup em "Meu rolê" para copiar.

## Desenvolvimento

- `app/assets`: interface (HTML, CSS e JS). `dados.js` é gerado por `tools/extrair.py`.
- `app/src`: parte Android (WebView, gravação, navegador interno, tela cheia).
- `./build.sh`: gera `Sk8ing.apk`. Requer JDK 17+ e Android SDK (`platforms;android-35`, `build-tools;35.0.0`).
- `node tests/ui.js`: testes da interface (Playwright).

A chave de assinatura (`chave-assinatura.jks`) não fica no repositório. Coloque-a na raiz antes de compilar: um APK assinado com outra chave não atualiza o app já instalado. Aumente `VERSION_CODE` a cada versão.

© 2026 Salomão Brito. Todos os direitos reservados.
