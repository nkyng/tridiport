# Como a TridiPort funciona

[← Voltar ao README](../README.md)

## O que a conversão faz

- Troca máquina, processo e filamentos pelos perfis oficiais da impressora escolhida.
- Usa o perfil com a mesma altura de camada do perfil escolhido no MakerWorld (0,16 vira 0,16). Se a impressora não tem perfil nessa altura, usa o 0,20 mm Standard.
- Mantém os ajustes do autor: paredes, preenchimento, suportes, brim, ironing, costura, temperaturas personalizadas e outros.
- Mantém as cores de cada parte. Nas multicoloridas, completa até 4 slots de filamento; com 5 cores ou mais, mantém todas.
- Reposiciona as placas para a mesa da impressora, centraliza os objetos e coloca a torre de limpeza dentro da mesa, longe das peças.

## Qual fatiador abre o arquivo

| Impressora | Perfis usados | Abre como projeto nativo em |
|---|---|---|
| Creality | Creality Print (oficiais) | Creality Print |
| Bambu Lab, Anycubic, Elegoo | OrcaSlicer (oficiais do fabricante) | OrcaSlicer, Bambu Studio, Anycubic Slicer Next, ElegooSlicer |
| Flashforge | Orca-Flashforge | Flash Studio / Orca-Flashforge |
| Snapmaker U1 | Snapmaker Orca | Snapmaker Orca |

O arquivo é baixado para a pasta de Downloads. Abra pelo balão de downloads do Chrome ou com dois cliques: ele abre no fatiador que o seu sistema usa para `.3mf`.

No Creality Print o projeto abre direto, sem pedir para escolher a impressora, com o perfil, os filamentos e a altura de camada da conversão.

## Quando o MakerWorld muda

A TridiPort tenta baixar o 3MF nesta ordem:

| # | Método | Como |
|---|---|---|
| 1 | API do MakerWorld | Pede o 3MF direto, sem clicar em menus |
| 2 | Menu nativo | Abre "Baixar 3MF" como um usuário faria |
| 3 | Manual | Se tudo falhar, aparece "Arraste o 3MF aqui" ou "Escolher arquivo 3MF". Também dá para soltar um `.3mf` direto no botão |

A ordem dos métodos, o endereço da API e as tolerâncias ficam em [`config.json`](../config.json). A extensão lê esse arquivo (só dados, sem código) a cada 6 h. Se o MakerWorld mudar algo, basta editar o `config.json` neste repositório: todos os usuários recebem a correção sem nova versão na loja.

## Converter arquivos de outros sites

Na página de opções (clique no ícone da TridiPort), solte um 3MF baixado de qualquer site (Printables, Thingiverse, Cults…) em **Converter um arquivo**. A extensão gera a versão para a impressora escolhida, no seu computador. Um 3MF sem perfil de impressão recebe o perfil 0,20 mm Standard e o PLA da impressora.

## Privacidade

Tudo roda no seu computador. Nenhum arquivo é enviado para servidor e não há limite de uso. Veja [PRIVACY.md](../PRIVACY.md).
