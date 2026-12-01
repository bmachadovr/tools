# Gerador de Templates

Ferramenta estática, independente, para criar e copiar mensagens comerciais. Acesso pelo menu Tools. Sem login, servidor, IA ou envio automático.

- Biblioteca base: 11 mensagens iniciais em `templates.json`, agrupadas em painéis recolhíveis; a estratégia aparece apenas na interface. É possível editar, excluir e criar modelos base no navegador.
- Meus templates: favoritos e modelos próprios, com busca independente; dados guardados no LocalStorage deste navegador.
- Criar: escolha entre base e personalizado, edição de modelos, limpeza do editor sem exclusão, adaptação sem sobrescrever o original, campos dinâmicos `{{cliente}}`, tipos texto, moeda, número, percentual e data; prévia e cópia. Os valores preenchidos não são persistidos. Campos existentes devem ser preenchidos para copiar.
- Layout responsivo: três colunas acima de 1050px, com rolagem geral da página; abas em telas menores.

## Manutenção

Edite o JSON para incluir modelos nativos com id único, category, title, strategy, message e fields. Não altere IDs existentes para preservar favoritos. Alterações locais na base são armazenadas como substituições e exclusões por ID, preservando os favoritos e modelos personalizados anteriores. O JSON original não é alterado pela interface; mudanças locais não são compartilhadas com outros navegadores. Ao editar um modelo, o destino fica fixo; use Adaptar e salvar para criar uma cópia em outro destino. Sirva a pasta por HTTP para o fetch do JSON funcionar; não abra diretamente via file://. Não há sincronização entre navegadores. Confirme condições de campanhas, prazo, taxa, benefícios, disponibilidade e normas da instituição antes de enviar; estratégias não constituem prova de ofertas reais. Não inclua dados de clientes na mensagem-base salva.
