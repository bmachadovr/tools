# Gerador de Templates

Ferramenta estática para criar e copiar mensagens comerciais, sem servidor próprio, sem IA e sem envio automático.

- **Templates base:** biblioteca pública em `templates.json`, branch `main`. A leitura é pública e a criação, edição ou exclusão faz um commit no GitHub, mediante autorização explícita e token fine-grained com acesso somente ao repositório `bmachadovr/tools` e permissão Contents: Read and write. Use validade curta. O token é digitado em campo de senha, fica apenas na memória durante a operação, e é enviado exclusivamente à API do GitHub; nunca é salvo no navegador, URL ou repositório. O GitHub Pages pode levar algum tempo para refletir o commit.
- **Meus templates:** favoritos e personalizados locais, busca independente, painéis inicialmente recolhidos. Não há sincronização. Alterações locais antigas da base são recuperadas como cópias personalizadas; exclusões locais antigas deixam de ocultar templates públicos.
- **Editor:** destino base/personalizado, categoria em lista suspensa com as categorias públicas e opção de nova categoria, gatilho mental em lista suspensa com opções já existentes e gatilhos usuais. O destino fica fixo ao editar; Adaptar não sobrescreve o original. Campos dinâmicos e prévia; valores preenchidos não são persistidos. Limpar campos cancela a edição sem apagar os modelos.
- Layout responsivo: três colunas com rolagem geral; abas em telas menores.

## Manutenção

A API de conteúdo do GitHub lê a versão atual da base e utiliza o SHA do arquivo para prevenir sobrescritas concorrentes. Se o template foi alterado desde a abertura do editor, solicite que o usuário o reabra. O campo JSON `strategy` é mantido por compatibilidade e exibido como Gatilho mental. Não altere IDs existentes, para preservar os favoritos. O JSON também pode ser editado diretamente no GitHub. Não inclua dados de clientes na base pública nem nos modelos personalizados. Confirme as condições das ofertas e as normas aplicáveis antes de enviar. Sirva a pasta via HTTP.
