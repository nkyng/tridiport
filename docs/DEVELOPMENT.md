# Desenvolvimento

[← Voltar ao README](../README.md)

## Instalar pelo código

1. Baixe ou clone este repositório.
2. Abra `chrome://extensions` e ligue o **Modo do desenvolvedor**.
3. Clique em **Carregar sem compactação** e escolha a pasta do repositório.

Depois de mudar o código, clique em **Recarregar** (↻) no card da TridiPort e recarregue a página do MakerWorld.

## Adicionar impressoras

Impressoras com perfis no OrcaSlicer (a maioria do mercado) são geradas por um script:

1. Baixe o OrcaSlicer: `git clone --depth 1 https://github.com/OrcaSlicer/OrcaSlicer`
2. Para as Creality, baixe também o Creality Print: `git clone --depth 1 https://github.com/CrealityOfficial/CrealityPrint`
3. Acrescente a impressora em `PRINTERS`, no início de `tools/build_orca_profiles.py` (pasta da marca, `printer_model`, nome, sufixo do arquivo, multicor).
4. Rode:

```sh
CREALITYPRINT_PROFILES=CrealityPrint/resources/profiles \
ORCA_REGISTRY=orca_printers.js \
python3 tools/build_orca_profiles.py OrcaSlicer/resources/profiles assets/orca
```

O script gera um arquivo de perfis por impressora em `assets/orca/` e a lista `orca_printers.js`, que a página de opções e o conversor leem. Sem `CREALITYPRINT_PROFILES`, as Creality saem com os perfis do OrcaSlicer.

As Flashforge usam os perfis do Flashforge Bridge (`assets/c5/profiles.json`) e o Snapmaker U1 usa o conversor próprio; os três ficam em `FFC5_PRINTERS`, em `c5_converter.js`.

## Publicação

Um push na `main` que muda o `manifest.json` publica a versão na Chrome Web Store pelo GitHub Actions ([workflow](../.github/workflows/publish-chrome-web-store.yml)). Para lançar uma versão, suba o número em `version` e `version_name` nos dois manifestos.
