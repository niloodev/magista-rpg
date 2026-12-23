import type { IMailBody, IMailContent } from "./mail.types";
import { escapeHtml } from "./mail.utils";

function render({ subject, title, paragraphs, action, footer }: IMailBody): IMailContent {
  const text = [
    title,
    ...paragraphs,
    ...(action ? [`${action.label}: ${action.url}`] : []),
    footer,
  ];
  const html = [
    '<div style="background:#0b0206;padding:32px 16px;font-family:Arial,sans-serif;color:#f3e6ea">',
    '<div style="max-width:480px;margin:0 auto;background:#16060d;border:1px solid #5c0b25;padding:32px">',
    `<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:22px;color:#f58aa8">${escapeHtml(title)}</h1>`,
    ...paragraphs.map(
      (paragraph) =>
        `<p style="margin:0 0 16px;font-size:15px;line-height:1.6">${escapeHtml(paragraph)}</p>`,
    ),
    ...(action
      ? [
          `<p style="margin:24px 0"><a href="${escapeHtml(action.url)}" style="display:inline-block;background:#c41652;color:#ffffff;padding:12px 24px;font-size:15px;text-decoration:none">${escapeHtml(action.label)}</a></p>`,
          `<p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#cbb0ba;word-break:break-all">Se o botão não abrir, copie este endereço: ${escapeHtml(action.url)}</p>`,
        ]
      : []),
    `<p style="margin:0;font-size:13px;line-height:1.6;color:#cbb0ba">${escapeHtml(footer)}</p>`,
    "</div></div>",
  ];
  return { subject, text: text.join("\n\n"), html: html.join("") };
}

/**
 * Email with the link that confirms an address for an account.
 */
export function confirmEmailMessage(login: string, url: string, hours: number): IMailContent {
  return render({
    subject: "Confirme seu e-mail na Mesa Magista",
    title: "Confirme seu e-mail",
    paragraphs: [
      `Este e-mail foi cadastrado na conta ${login} da Mesa Magista.`,
      `Confirme para poder recuperar a senha por aqui. O link vale por ${hours} horas e só funciona uma vez.`,
    ],
    action: { label: "Confirmar e-mail", url },
    footer: "Se você não joga na Mesa Magista, ignore esta mensagem.",
  });
}

/**
 * Email with the link that sets a new password.
 */
export function resetPasswordMessage(login: string, url: string, minutes: number): IMailContent {
  return render({
    subject: "Redefinir a senha da Mesa Magista",
    title: "Redefinir senha",
    paragraphs: [
      `Recebemos um pedido para redefinir a senha da conta ${login}.`,
      `O link vale por ${minutes} minutos e só funciona uma vez.`,
    ],
    action: { label: "Criar nova senha", url },
    footer: "Se não foi você, ignore esta mensagem: sua senha continua a mesma.",
  });
}

/**
 * Notice sent after the password of an account changes.
 */
export function passwordChangedMessage(login: string): IMailContent {
  return render({
    subject: "Sua senha da Mesa Magista foi alterada",
    title: "Senha alterada",
    paragraphs: [
      `A senha da conta ${login} acabou de ser alterada e as outras sessões foram encerradas.`,
    ],
    footer: "Se não foi você, recupere a senha pela tela de login e avise o Mestre.",
  });
}

/**
 * Notice sent to a player when the GM generates a new password for the account; the password never goes in it.
 */
export function passwordResetByGmMessage(login: string): IMailContent {
  return render({
    subject: "O Mestre gerou uma senha nova para sua conta na Mesa Magista",
    title: "Senha nova gerada",
    paragraphs: [
      `O Mestre gerou uma senha nova para a conta ${login}. A antiga não vale mais e as sessões abertas foram encerradas.`,
      "Peça a senha nova ao Mestre e, depois de entrar, troque por uma só sua no Perfil.",
    ],
    footer: "Se você não esperava por isso, fale com o Mestre.",
  });
}

/**
 * Notice sent to the previous address after the email of an account changes.
 */
export function emailChangedMessage(login: string): IMailContent {
  return render({
    subject: "O e-mail da sua conta na Mesa Magista mudou",
    title: "E-mail alterado",
    paragraphs: [
      `A conta ${login} passou a usar outro e-mail. Este endereço não vale mais para ela.`,
    ],
    footer: "Se não foi você, avise o Mestre.",
  });
}

/**
 * Notice sent to the confirmed address as soon as a change to another email is asked for.
 */
export function emailChangeRequestedMessage(login: string): IMailContent {
  return render({
    subject: "Pedido de troca de e-mail na Mesa Magista",
    title: "Troca de e-mail pedida",
    paragraphs: [
      `Alguém com a senha da conta ${login} pediu para trocar o e-mail dela.`,
      "Este endereço continua valendo até o novo ser confirmado.",
    ],
    footer: "Se não foi você, troque a senha agora: isso cancela o pedido.",
  });
}
