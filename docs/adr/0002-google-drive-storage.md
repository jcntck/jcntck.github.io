# ADR-0002 — JSON no Google Drive

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

A biblioteca precisa acompanhar a mesma conta em dispositivos diferentes sem infraestrutura paga ou backend próprio. O titular confirmou os motivos da escolha do Drive: **custo, reaproveitamento da segurança do Google e simplicidade de armazenamento**.

## Decisão

Armazenar um envelope JSON em arquivo criado como `my-hub.json`, descoberto pela propriedade `myHubDocument = library-v1`. Usar GIS no navegador para autorização explícita com `drive.file` e `openid`; manter access token somente em memória e enviá-lo em cabeçalho HTTPS.

Criar o arquivo apenas na primeira gravação solicitada após ausência confirmada. Preservar seções/campos compatíveis e bloquear schema incompatível ou descoberta ambígua. O nome é apresentação; a propriedade identifica o documento. A biblioteca não é armazenada em Firebase.

## Alternativas registradas

`appDataFolder` foi preterido por ocultar o arquivo do titular. Um backend com autorização por código e manutenção de sessão acrescentaria infraestrutura fora da arquitetura escolhida. Não se usa um client secret dentro da SPA.

## Consequências

- A autorização dos arquivos é aplicada pelo Google e o titular pode acessar o JSON pelo Drive.
- Renovação Drive depende de interação; não existe sincronização com o navegador fechado.
- Busca/validação de documento e confirmação por releitura são responsabilidade do adaptador.
- Arquivo único simplifica persistência, mas transfere o documento completo e não oferece transação entre dispositivos.
- A segurança do provedor não substitui a proteção do código/navegador. Não há criptografia adicional de documento ou política própria de backup/retenção definida.

## Evidências

- [Design da biblioteca em nuvem](../../openspec/changes/archive/2026-11-07-add-cloud-library/design.md).
- [DriveStorage](../../src/integrations/google-drive/drive.ts), [GIS](../../src/integrations/google-drive/identity.ts), [contrato](../storage-contract.md).
- Confirmação do titular nesta revisão documental, em 2026-12-25, sobre os motivos da escolha e ausência de política adicional de retenção/backup.
