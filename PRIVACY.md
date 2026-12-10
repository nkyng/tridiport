# TridiPort — Política de privacidade / Privacy policy

Última atualização / Last updated: 2026-12-10

## Português

A TridiPort não coleta, não vende e não compartilha dados pessoais.

| Dado | Para quê | Fica guardado? | É enviado? |
|---|---|---|---|
| Página do modelo no MakerWorld | Mostrar o botão da impressora e detectar o download do 3MF | Não | Não |
| Arquivo 3MF baixado do MakerWorld | Converter para a impressora escolhida, no próprio navegador | Não | Não |
| Configurações (impressora, bico, mesa, filamento) | Lembrar suas escolhas | Sim, no armazenamento do navegador (`chrome.storage`) | Não; podem sincronizar entre os seus navegadores pela conta Google, se a sincronização do Chrome estiver ligada |

- A conversão acontece inteira no seu computador. Nenhum arquivo vai para servidor.
- O download do 3MF usa a sua própria sessão no MakerWorld, como se você tivesse
  clicado em "Baixar 3MF".
- A extensão lê um arquivo de configuração público (`config.json`, só dados, sem código)
  em `raw.githubusercontent.com/nkyng/tridiport`, para se adaptar a mudanças do MakerWorld
  sem precisar de nova versão. Nenhum dado seu é enviado nessa leitura.
- Se o download automático falhar, você pode escolher ou arrastar um 3MF do seu
  computador; ele é lido só no navegador.
- Não há analytics, rastreamento, anúncios ou cookies próprios.

Permissões:
- `downloads`: salvar o arquivo convertido.
- `storage`: guardar as suas configurações.
- Acesso a `makerworld.com`: mostrar o botão e ler o 3MF que você pediu para converter.

## English

TridiPort does not collect, sell or share personal data. Conversion runs entirely in
your browser; no file is uploaded anywhere. The extension stores only your settings
(printer, nozzle, bed, filament profiles) in `chrome.storage`, which Chrome may sync
across your own browsers. It reads a public, data-only configuration file (`config.json`) from
`raw.githubusercontent.com/nkyng/tridiport` to adapt to MakerWorld changes; no user data is
sent. A 3MF you pick or drop manually is read only inside the browser. It has no analytics,
tracking or ads.

Permissions: `downloads` (save the converted file), `storage` (keep your settings) and
access to `makerworld.com` (show the printer button and read the 3MF you asked to convert).

Contato / Contact: WhatsApp (31) 99225-9838 · tridimenta.com.br
