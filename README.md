<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-clara.svg">
    <img src="assets/brand/logo-principal.svg" width="220" alt="Tridimenta">
  </picture>
</p>

# TridiPort

**Do MakerWorld para a sua impressora, em 1 clique.**
*From MakerWorld to your printer, in one click.*

TridiPort é uma extensão gratuita para Chrome e Edge. Ela coloca o botão da sua
impressora ao lado de "Todas as impressoras" na página de um modelo do MakerWorld.
Com ele selecionado, o "Baixar 3MF" vira **"Converter para <impressora>"** e baixa o
projeto já ajustado para ela. A conversão roda no seu computador: nenhum arquivo é
enviado para servidor e não há limite de uso.

## Impressoras

| Impressora | Arquivo gerado | Fatiador |
|---|---|---|
| Flashforge Creator 5 | `Nome_CREATOR5.3mf` | Flash Studio / Orca-Flashforge |
| Flashforge Creator 5 Pro | `Nome_CREATOR5PRO.3mf` | Flash Studio / Orca-Flashforge |
| Flashforge AD5X | `Nome_AD5X.3mf` | Orca-Flashforge |
| Flashforge Adventurer 5M | `Nome_AD5M.3mf` | Orca-Flashforge |
| Flashforge Adventurer 5M Pro | `Nome_AD5MPRO.3mf` | Orca-Flashforge |
| Snapmaker U1 | `Nome-U1.3mf` | Snapmaker Orca |
| Creality K1, K1C, K1 Max, K1 SE | `Nome_K1C.3mf` etc. | Creality Print / OrcaSlicer |
| Creality K2, K2 Pro, K2 Plus, Hi | `Nome_K2PLUS.3mf` etc. | Creality Print / OrcaSlicer |
| Creality Ender-3 V3, V3 SE, V3 KE, V3 Plus | `Nome_ENDER3V3KE.3mf` etc. | Creality Print / OrcaSlicer |
| Anycubic Kobra 3, 3 V2, 3 Max, 3 Max V2 | `Nome_KOBRA3V2.3mf` etc. | Anycubic Slicer Next / OrcaSlicer |
| Anycubic Kobra S1, S1 Max | `Nome_KOBRAS1.3mf` etc. | Anycubic Slicer Next / OrcaSlicer |
| Elegoo Centauri Carbon, Centauri Carbon 2 | `Nome_CC.3mf`, `Nome_CC2.3mf` | ElegooSlicer / OrcaSlicer |
| Bambu Lab A1, A1 mini, A2L, P1P, P1S, P2S, X1 Carbon, X1E, H2S | `Nome_A1.3mf` etc. | Bambu Studio / OrcaSlicer |

## Converter arquivos de outros sites

Na página de opções (clique no ícone da TridiPort), solte um 3MF baixado de qualquer site
(Printables, Thingiverse, Cults…) em **Converter um arquivo**. A extensão gera a versão para a
impressora escolhida, no seu computador. Um 3MF sem perfil de impressão recebe o perfil
0,20 mm Standard e PLA da impressora.

## Como usar

| Passo | O que fazer |
|---|---|
| 1 | Clique no ícone da TridiPort e escolha a impressora, o bico, a mesa e os perfis de filamento |
| 2 | Abra um modelo no MakerWorld e escolha o perfil de impressão |
| 3 | Clique no botão da sua impressora, ao lado de "Todas as impressoras" |
| 4 | Clique em **Converter para…** e abra o arquivo no fatiador |

Sempre confira o projeto no fatiador antes de imprimir.

## O que a conversão faz (Flashforge)

- Troca máquina, processo e filamentos pelos perfis oficiais da impressora escolhida.
- Usa o perfil oficial com a mesma altura de camada do perfil escolhido no MakerWorld (0,16 vira 0,16). Se a impressora não tem perfil oficial nessa altura, usa o 0,20 mm Standard, com camada de 0,20.
- Mantém os ajustes do autor: paredes, preenchimento, suportes,
  brim, ironing, costura, temperaturas personalizadas e outros.
- Completa até 4 slots de filamento nas multicoloridas; com 5 cores ou mais, mantém todas.
- Reposiciona as placas para a mesa da impressora e centraliza os objetos.

O Snapmaker U1 usa o conversor da extensão MakerWorld to Snapmaker U1, com as opções (filamentos, brim, excluir objeto, várias placas, OrcaSlicer comum) na própria página de opções da TridiPort.

## Quando o MakerWorld muda

A TridiPort tenta baixar o 3MF nesta ordem:

| # | Método | Como |
|---|---|---|
| 1 | API do MakerWorld | Pede o 3MF direto, sem clicar em menus |
| 2 | Menu nativo | Abre "Baixar 3MF" como antes |
| 3 | Manual | Se tudo falhar, aparece "Arraste o 3MF aqui" ou "Escolher arquivo 3MF". Também dá para soltar um `.3mf` direto no botão |

A ordem dos métodos, o endereço da API e as tolerâncias ficam em [`config.json`](config.json).
A extensão lê esse arquivo (só dados, sem código) a cada 6 h. Se algo quebrar, basta editar o
`config.json` neste repositório: todos os usuários recebem a correção sem nova versão na loja.

## Instalar pelo código

1. Baixe ou clone este repositório.
2. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta do repositório.

## Adicionar impressoras

Impressoras com perfis no OrcaSlicer (a maioria do mercado) são geradas por um script:

1. Baixe o OrcaSlicer: `git clone --depth 1 https://github.com/OrcaSlicer/OrcaSlicer`
2. Acrescente a impressora em `PRINTERS`, no início de `tools/build_orca_profiles.py`
   (pasta da marca, `printer_model` do OrcaSlicer, nome, sufixo do arquivo, multicor).
3. Rode:
   `ORCA_REGISTRY=orca_printers.js python3 tools/build_orca_profiles.py OrcaSlicer/resources/profiles assets/orca`

O script gera um arquivo de perfis por impressora em `assets/orca/` e a lista
`orca_printers.js`, que a página de opções e o conversor leem.

As Flashforge usam os perfis do Flashforge Bridge (`assets/c5/profiles.json`) e o
Snapmaker U1 usa o conversor próprio; os três ficam em `FFC5_PRINTERS`, em `c5_converter.js`.

## Privacidade

A TridiPort não coleta, não armazena e não envia dados pessoais. Veja `PRIVACY.md`.

## Créditos

- **Flashforge Bridge** (zamora322): motor de conversão das Flashforge, portado de
  Rust para JavaScript com autorização do autor.
- **MakerWorld to Snapmaker U1** (Dragon2203, gwmeek): integração com o MakerWorld e
  conversor do U1.
- **bambu-to-snapmaker-u1** (thadius83): partes do conversor do U1.
- **Orca-Flashforge / OrcaSlicer**: perfis das impressoras (AGPL-3.0).

Licenças e avisos completos em `LICENSE` e `THIRD_PARTY_NOTICES.md`.

TridiPort não tem vínculo com MakerWorld, Bambu Lab, Flashforge ou Snapmaker.
Os nomes dessas marcas aparecem só para indicar compatibilidade.

---

Feito pela [Tridimenta](https://tridimenta.com.br), impressão 3D em Viçosa-MG · @tridimenta
