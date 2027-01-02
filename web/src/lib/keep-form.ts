// Envia o formulário sem deixar o React apagar os campos.
// Com <form action={...}> o React limpa tudo depois de enviar, até quando a resposta é um erro,
// e a pessoa perde o que digitou. Aqui o envio é feito à mão: se der erro, tudo continua preenchido;
// se der certo, quem chamou limpa o formulário (ou fecha a janela).
import { startTransition, type FormEvent } from "react";

export function keepOnError(send: (form: FormData) => void) {
  return (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const submitter = (e.nativeEvent as SubmitEvent).submitter;
    const form = new FormData(e.currentTarget, submitter instanceof HTMLButtonElement ? submitter : null);
    startTransition(() => send(form));
  };
}
