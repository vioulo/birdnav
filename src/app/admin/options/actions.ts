"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { buildOptionsFeedbackHref } from "@/app/admin/options/schema";
import { requireAdmin } from "@/lib/auth";
import { sendMail, verifyMailTransport, type MailConfig } from "@/lib/mail";
import { getOptionValue } from "@/lib/options";
import {
  parseMailSettings,
  parseMailTestForm,
  parseOptionsForm,
} from "@/lib/validation";
import {
  updateAdminOptions,
  updateMailOptions,
} from "@/services/options/options-admin-service";

function revalidateOptionAdminPaths() {
  revalidatePath("/");
  revalidatePath("/admin/options");
}

/**
 * 表单密码留空表示沿用已保存的值；其余字段以当前表单为准。
 */
async function readMailConfigFromForm(formData: FormData) {
  const parsed = parseMailSettings(formData);

  if (!parsed.success) {
    return {
      ok: false as const,
      message: parsed.error.issues[0]?.message || "邮件配置无效。",
    };
  }

  const storedPassword = parsed.data.password
    ? parsed.data.password
    : await getOptionValue("mail.smtp_password");

  return {
    ok: true as const,
    config: {
      enabled: parsed.data.enabled,
      host: parsed.data.host,
      port: parsed.data.port,
      secure: parsed.data.secure,
      user: parsed.data.user,
      password: storedPassword,
      fromName: parsed.data.fromName,
      fromAddress: parsed.data.fromAddress,
    },
  };
}

type MailIntent = "verify" | "test";

/**
 * 同一个表单承载三种提交：
 * - intent=save（默认）：保存站点与邮件配置
 * - intent=verify：只验证 SMTP 连接与登录
 * - intent=test：向测试收件地址发送一封测试邮件
 */
export async function saveOptionsAction(formData: FormData) {
  const admin = await requireAdmin();
  const tab = String(formData.get("tab") || "");
  const intent = String(formData.get("intent") || "save");

  // 验证/测试只关心邮件字段，不因其他分组的站点配置未填而失败。
  if (intent === "verify" || intent === "test") {
    const mail = await readMailConfigFromForm(formData);

    if (!mail.ok) {
      redirect(buildOptionsFeedbackHref("error", mail.message, "mail"));
    }

    await runMailIntent(intent, mail.config, formData);
  }

  const parsed = parseOptionsForm(formData);

  if (!parsed.success) {
    redirect(
      buildOptionsFeedbackHref(
        "error",
        parsed.error.issues[0]?.message || "配置内容无效。",
        tab,
      ),
    );
  }

  const mail = await readMailConfigFromForm(formData);

  if (!mail.ok) {
    redirect(buildOptionsFeedbackHref("error", mail.message, "mail"));
  }

  const {
    siteTitle,
    siteSubtitle,
    siteDescription,
    siteKeywords,
    siteUrl,
    siteOgImage,
    uiRadius,
    clickBehavior,
    homePageSize,
    homeFeaturedLimit,
    footerCopyright,
    footerLinks,
    navLinks,
    userRegistrationOpen,
    userRequireEmailVerification,
    userPublicProfiles,
    userMaxBookmarks,
    userMaxCategories,
    userMaxPublicItems,
  } = parsed.data;

  await updateAdminOptions({
    adminId: admin.id,
    siteTitle,
    siteSubtitle,
    siteDescription,
    siteKeywords,
    siteUrl: siteUrl || undefined,
    siteOgImage: siteOgImage || undefined,
    uiRadius,
    clickBehavior,
    homePageSize,
    homeFeaturedLimit,
    footerCopyright,
    footerLinks,
    navLinks,
    userRegistrationOpen,
    userRequireEmailVerification,
    userPublicProfiles,
    userMaxBookmarks,
    userMaxCategories,
    userMaxPublicItems,
  });

  await updateMailOptions({ adminId: admin.id, config: mail.config });

  revalidateOptionAdminPaths();
  redirect(buildOptionsFeedbackHref("success", "配置保存成功。", tab));
}

async function runMailIntent(
  intent: MailIntent,
  config: MailConfig,
  formData: FormData,
): Promise<never> {
  if (intent === "verify") {
    try {
      await verifyMailTransport(config);
    } catch (error) {
      const message = error instanceof Error ? error.message : "SMTP 连接失败。";
      redirect(buildOptionsFeedbackHref("error", `SMTP 连接失败：${message}`, "mail"));
    }

    redirect(buildOptionsFeedbackHref("success", "SMTP 连接与登录验证通过。", "mail"));
  }

  const parsedRecipient = parseMailTestForm(formData);

  if (!parsedRecipient.success) {
    redirect(
      buildOptionsFeedbackHref(
        "error",
        parsedRecipient.error.issues[0]?.message || "收件地址无效。",
        "mail",
      ),
    );
  }

  if (!config.enabled) {
    redirect(buildOptionsFeedbackHref("error", "请先勾选「启用邮件发送」。", "mail"));
  }

  try {
    await sendMail(
      {
        to: parsedRecipient.data.to,
        subject: "BirdNav 测试邮件",
        text: "这是一封来自 BirdNav 后台「邮件发送」配置的测试邮件。收到即表示 SMTP 配置可用。",
      },
      config,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "发送失败。";
    redirect(buildOptionsFeedbackHref("error", `测试邮件发送失败：${message}`, "mail"));
  }

  redirect(
    buildOptionsFeedbackHref("success", `测试邮件已发送至 ${parsedRecipient.data.to}。`, "mail"),
  );
}
