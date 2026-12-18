// Not guarded with "server-only": scripts/mail-retry.ts imports this from the CLI.
// It pulls in Node-only modules, so it still cannot be bundled for the browser.

import nodemailer from "nodemailer";

import { getOptionsMap } from "@/lib/options";

const SMTP_TIMEOUT_MS = 10_000;
const mailAddressPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type MailConfig = {
  enabled: boolean;
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  fromName: string;
  fromAddress: string;
};

export type MailConfigState =
  | { ready: true; config: MailConfig }
  | { ready: false; reason: string };

/**
 * 配置自检：必填项、端口范围与地址格式。不连接服务器。
 */
export function inspectMailConfig(config: MailConfig) {
  const issues: string[] = [];
  const sender = config.fromAddress || config.user;

  if (!config.host) {
    issues.push("缺少 SMTP 服务器地址。");
  }

  if (!Number.isInteger(config.port) || config.port < 1 || config.port > 65535) {
    issues.push("SMTP 端口必须在 1-65535 之间。");
  }

  if (!sender || !mailAddressPattern.test(sender)) {
    issues.push("缺少合法的发件人地址。");
  }

  if (config.user && !config.password) {
    issues.push("已填写 SMTP 用户名，但密码或授权码为空。");
  }

  return issues;
}

/**
 * 从基础配置读取 SMTP 设置。
 * 未启用或配置不完整时返回不可发送的原因，而不是抛错。
 */
export async function getMailConfig(): Promise<MailConfigState> {
  const options = await getOptionsMap();
  const config: MailConfig = {
    enabled: options["mail.enabled"] === "true",
    host: options["mail.smtp_host"]?.trim() || "",
    port: Number(options["mail.smtp_port"] || "465"),
    // 隐式 TLS（465 常见）；关闭时走 STARTTLS（587 常见）。
    secure: options["mail.smtp_secure"] === "true",
    user: options["mail.smtp_user"]?.trim() || "",
    password: options["mail.smtp_password"] || "",
    fromName: options["mail.from_name"]?.trim() || "",
    fromAddress: options["mail.from_address"]?.trim() || "",
  };

  if (!config.enabled) {
    return { ready: false, reason: "邮件发送未启用。" };
  }

  const issues = inspectMailConfig(config);

  if (issues.length) {
    return { ready: false, reason: issues[0] };
  }

  return { ready: true, config };
}

function createTransport(config: MailConfig) {
  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: config.user
      ? { user: config.user, pass: config.password }
      : undefined,
    connectionTimeout: SMTP_TIMEOUT_MS,
    greetingTimeout: SMTP_TIMEOUT_MS,
    socketTimeout: SMTP_TIMEOUT_MS,
  });
}

function formatFrom(config: MailConfig) {
  const address = config.fromAddress || config.user;

  return config.fromName ? { name: config.fromName, address } : address;
}

/**
 * 发送纯文本邮件。不传 config 时使用已保存的配置。
 */
export async function sendMail(
  message: { to: string; subject: string; text: string },
  configOverride?: MailConfig,
) {
  const config = configOverride ?? (await requireMailConfig());
  const transport = createTransport(config);

  try {
    return await transport.sendMail({
      from: formatFrom(config),
      to: message.to,
      subject: message.subject,
      text: message.text,
    });
  } finally {
    transport.close();
  }
}

/**
 * 验证 SMTP 连接与登录，不发送邮件。不传 config 时使用已保存的配置。
 */
export async function verifyMailTransport(configOverride?: MailConfig) {
  const config = configOverride ?? (await requireMailConfig());
  const transport = createTransport(config);

  try {
    await transport.verify();
  } finally {
    transport.close();
  }
}

async function requireMailConfig() {
  const state = await getMailConfig();

  if (!state.ready) {
    throw new Error(state.reason);
  }

  return state.config;
}
