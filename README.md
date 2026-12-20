<p align="center">
  <a href="https://chromewebstore.google.com/detail/gicbcmejmgnlopngnhjiibfepbiebdnk"><img src="docs/assets/readme/hero.gif" width="810" alt="TridiPort: do MakerWorld para a sua impressora, em 1 clique. O botão da extensão trocando entre Creator 5, K1C, Kobra 3 V2, U1, K2 Plus e K1 Max"></a>
</p>

<p align="center">
  <a href="https://chromewebstore.google.com/detail/gicbcmejmgnlopngnhjiibfepbiebdnk"><img src="https://img.shields.io/chrome-web-store/v/gicbcmejmgnlopngnhjiibfepbiebdnk?label=Chrome%20Web%20Store&color=FF5C39" alt="Versão na Chrome Web Store"></a>
  <a href="https://chromewebstore.google.com/detail/gicbcmejmgnlopngnhjiibfepbiebdnk"><img src="https://img.shields.io/chrome-web-store/users/gicbcmejmgnlopngnhjiibfepbiebdnk?label=usu%C3%A1rios&color=14161B" alt="Usuários"></a>
  <a href="https://chromewebstore.google.com/detail/gicbcmejmgnlopngnhjiibfepbiebdnk"><img src="https://img.shields.io/chrome-web-store/rating/gicbcmejmgnlopngnhjiibfepbiebdnk?label=avalia%C3%A7%C3%A3o&color=14161B" alt="Avaliação"></a>
  <img src="https://img.shields.io/badge/pre%C3%A7o-gr%C3%A1tis-14161B" alt="Grátis">
  <a href="https://github.com/nkyng/tridiport/actions/workflows/publish-chrome-web-store.yml"><img src="https://github.com/nkyng/tridiport/actions/workflows/publish-chrome-web-store.yml/badge.svg" alt="Publicação"></a>
</p>

## Sobre

A TridiPort é uma extensão gratuita para Chrome, Edge e Brave. Na página de um modelo do MakerWorld, ela coloca o botão da **sua** impressora ao lado de "Todas as impressoras". Um clique em **Converter para…** baixa o projeto já ajustado: perfil oficial da impressora, cores no lugar e a mesma altura de camada que o autor escolheu.

A conversão roda no seu computador. Nenhum arquivo é enviado para servidor e não há limite de uso.

*From MakerWorld to your printer, in one click. A free browser extension that converts MakerWorld 3MF projects for 35 printers from 6 brands, right in your browser.*

## Demo

<p align="center">
  <a href="docs/assets/video/tridiport-demo.mp4"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/demo-video-dark.png"><img src="docs/assets/readme/demo-video-light.png" width="400" alt="Ver o vídeo de 18 segundos: do MakerWorld ao Creality Print"></picture></a>
  <a href="docs/SCREENSHOTS.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/screenshots-dark.png"><img src="docs/assets/readme/screenshots-light.png" width="400" alt="Capturas de tela, passo a passo"></picture></a>
</p>

## Instalação

<p align="center">
  <a href="https://chromewebstore.google.com/detail/gicbcmejmgnlopngnhjiibfepbiebdnk"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/install-chrome-dark.png"><img src="docs/assets/readme/install-chrome-light.png" width="263" alt="Instalar grátis na Chrome Web Store"></picture></a>
  <a href="https://chromewebstore.google.com/detail/gicbcmejmgnlopngnhjiibfepbiebdnk"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/install-edge-dark.png"><img src="docs/assets/readme/install-edge-light.png" width="263" alt="Edge e Brave: instalar pela Chrome Web Store"></picture></a>
  <a href="docs/DEVELOPMENT.md#instalar-pelo-código"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/install-source-dark.png"><img src="docs/assets/readme/install-source-light.png" width="263" alt="Instalar pelo código, no modo do desenvolvedor"></picture></a>
</p>

## Como usar

| Passo | O que fazer |
|---|---|
| 1 | Clique no ícone da TridiPort e escolha a marca, o modelo, o bico, a mesa e os filamentos |
| 2 | Abra um modelo no MakerWorld e escolha o perfil de impressão |
| 3 | Clique em **Converter para…**: o 3MF convertido vai para a pasta de Downloads |
| 4 | Abra o arquivo no seu fatiador, confira e imprima |

## Impressoras

<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/printers-dark.png"><img src="docs/assets/readme/printers-light.png" width="810" alt="35 impressoras de 6 marcas: Creality, Bambu Lab, Anycubic, Flashforge, Elegoo e Snapmaker"></picture>
</p>

As Creality saem com os perfis oficiais do Creality Print e abrem nele como projeto nativo. As demais usam os perfis oficiais de cada fabricante publicados no OrcaSlicer. Detalhes em [Como funciona](docs/HOW-IT-WORKS.md).

## Recursos

- **1 clique no MakerWorld:** o botão da sua impressora aparece na página do modelo.
- **Perfis oficiais:** máquina, processo e filamentos do fabricante, com a altura de camada do autor.
- **Cores no lugar:** cada parte mantém o filamento; multicoloridas ganham a torre de limpeza dentro da mesa.
- **Outros sites:** solte um 3MF do Printables, Thingiverse ou Cults na página de opções.
- **Resiliente:** se o MakerWorld mudar, a correção chega pelo [`config.json`](config.json), sem esperar nova versão da loja.
- **Privado:** tudo roda no navegador; nada é enviado para servidor.

## Guias

<p align="center">
  <a href="docs/HOW-IT-WORKS.md"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/convert-file-dark.png"><img src="docs/assets/readme/convert-file-light.png" width="400" alt="Converter arquivos de outros sites"></picture></a>
</p>

| Guia | Para quê |
|---|---|
| [Como funciona](docs/HOW-IT-WORKS.md) | O que a conversão muda, qual fatiador abre e o que acontece quando o MakerWorld muda |
| [Desenvolvimento](docs/DEVELOPMENT.md) | Instalar pelo código, adicionar impressoras e publicar |
| [Privacidade](PRIVACY.md) | O que a extensão acessa (e o que não acessa) |

## Créditos

- **Flashforge Bridge** (zamora322): motor de conversão das Flashforge, portado de Rust para JavaScript com autorização do autor.
- **MakerWorld to Snapmaker U1** (Dragon2203, gwmeek): integração com o MakerWorld e conversor do U1.
- **bambu-to-snapmaker-u1** (thadius83): partes do conversor do U1.
- **OrcaSlicer, Orca-Flashforge e Creality Print**: perfis das impressoras (AGPL-3.0).

Licenças e avisos completos em [LICENSE](LICENSE) e [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

A TridiPort não tem vínculo com MakerWorld, Bambu Lab, Creality, Anycubic, Elegoo, Flashforge ou Snapmaker. Os nomes das marcas aparecem só para indicar compatibilidade.

## Apoie

Gostou? Deixe uma avaliação na [Chrome Web Store](https://chromewebstore.google.com/detail/gicbcmejmgnlopngnhjiibfepbiebdnk), dê uma ⭐ aqui no GitHub e siga [@tridimenta](https://instagram.com/tridimenta).

---

<p align="center">
  <a href="https://tridimenta.com.br"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-clara.svg"><img src="assets/brand/logo-principal.svg" width="160" alt="Tridimenta"></picture></a>
</p>
