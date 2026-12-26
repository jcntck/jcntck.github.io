# ADR-0003 — Login independente da conexão Drive

- Status: **Aceita e implementada**.
- Registro retrospectivo: 2026-12-25; aplicação de referência: 0.6.2.

## Contexto

O token Drive é volátil e não deve ser tratado como sessão global persistente. O usuário decidiu manter login por até 30 dias sem transformar o Drive em fonte de autenticação ou introduzir backend de renovação.

## Decisão

Usar Firebase Authentication com Google, autorizado no plano Spark, para identidade. O SDK gerencia sua persistência, preferindo IndexedDB, depois localStorage e memória. O hub revalida a identidade pelo serviço e limita a sessão a 30 dias desde `authTime`, sem renovação deslizante.

Login não solicita Drive. GIS continua separado e, antes de consultar documentos, a aplicação compara `UserInfo.sub` com o identificador Google associado ao usuário Firebase. Logout/troca invalidam o estado privado e a sessão Drive; desconexão/expiração somente Drive preservam o login.

## Alternativas registradas

GIS isolado não atendia à experiência persistente desejada. Backend de refresh Drive ampliaria a infraestrutura. Perfil ou booleano local com validade de 30 dias não verificariam identidade e foram rejeitados como fonte de login.

## Consequências

- Refresh pode restaurar login e cache sem restaurar token Drive.
- A persistência de credenciais Firebase pelo SDK é uma exceção deliberada à volatilidade dos tokens Drive.
- Falha de rede durante revalidação pode impedir acesso pessoal, mesmo com cache; não há promessa de login offline.
- O prazo é uma política cliente e não protege contra adulteração deliberada do navegador.
- Firebase fica restrito a identidade; não se habilitam serviços pagos ou migração automática de plano. O plano ativo atual não foi auditado nesta revisão.

## Evidências

- [Design de login](../../openspec/changes/archive/2026-11-07-add-google-sign-in/design.md).
- [AuthPort e AuthSession](../../src/shared/session/auth-session.ts), [adaptador Firebase](../../src/integrations/firebase/auth.ts), [conferência da conta](../../src/integrations/google-drive/session.ts), [guia Firebase](../firebase-setup.md).
