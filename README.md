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

A lista fica em `FFC5_PRINTERS`, na seção "Printer registry" de `c5_converter.js`.
Impressoras convertidas pelo motor do Flashforge Bridge precisam de um pacote de
perfis (máquina, processo e filamentos) em `assets/c5/profiles.json`.

## Privacidade

A TridiPort não coleta, não armazena e não envia dados pessoais. Veja `PRIVACY.md`.

## Créditos

- **Flashforge Bridge** (zamora322): motor de conversão das Flashforge, portado de
  Rust para JavaScript com autorização do autor.
- **MakerWorld to Snapmaker U1** (Dragon2203, gwmeek): integração com o MakerWorld e
  conversor do U1.
- **bambu-to-snapmaker-u1** (thadius83): partes do conversor do U1.
- **Orca-Flashforge / OrcaSlicer**: perfis das impressoras.

Licenças e avisos completos em `LICENSE` e `THIRD_PARTY_NOTICES.md`.

TridiPort não tem vínculo com MakerWorld, Bambu Lab, Flashforge ou Snapmaker.
Os nomes dessas marcas aparecem só para indicar compatibilidade.

---

Feito pela [Tridimenta](https://tridimenta.com.br), impressão 3D em Viçosa-MG · @tridimenta
