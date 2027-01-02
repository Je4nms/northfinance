// Registro de erros do servidor (aparece em Logs, no painel da Vercel).
// Regra: nada de dado pessoal. Só a tela, o tipo de pedido, o nome do erro e o código "digest",
// que é o mesmo que o Next mostra ao usuário e serve para achar o erro nos logs.
import type { Instrumentation } from "next";

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  const err = error as Error & { digest?: string };
  const path = request.path.split("?")[0]; // sem a parte "?..." do endereço, que pode ter filtros e datas
  console.error(
    JSON.stringify({
      tipo: "erro-servidor",
      tela: context.routePath,
      caminho: path,
      metodo: request.method,
      onde: context.routerKind + "/" + context.routeType,
      erro: err?.name ?? "Error",
      digest: err?.digest,
    }),
  );
};
