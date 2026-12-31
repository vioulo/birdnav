import { z } from "zod";

import { isSiteClickBehavior } from "@/lib/options";
import { normalizeUrl, slugifySite, stripLinkConfigParams, stripUrlParams } from "@/lib/utils";

const colorHexPattern = /^#([0-9a-f]{6})$/i;
const httpUrlPattern = /^https?:\/\//i;

function toOptionalString(value: unknown) {
  const normalized = String(value ?? "").trim();
  return normalized ? normalized : undefined;
}

function toOptionalNumber(value: unknown) {
  const normalized = String(value ?? "").trim();
  return normalized ? Number(normalized) : 0;
}

const optionalHttpUrl = z
  .string()
  .url("请输入合法链接。")
  .refine((value) => httpUrlPattern.test(value), "仅支持 http 或 https 链接。")
  .optional();

export const loginSchema = z.object({
  username: z.string().trim().min(1, "请输入用户名。").max(64, "用户名过长。"),
  password: z.string().min(1, "请输入密码。").max(255, "密码过长。"),
});

export const emailBindingSchema = z.object({
  email: z.string().trim().toLowerCase().email("请输入合法邮箱。").max(191, "邮箱过长。"),
  currentPassword: z.string().min(1, "请输入当前密码。").max(255, "当前密码过长。"),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z.string().min(1, "请输入当前密码。").max(255, "当前密码过长。"),
    nextPassword: z
      .string()
      .min(8, "新密码至少需要 8 位。")
      .max(255, "新密码过长。"),
    confirmPassword: z.string().min(1, "请再次输入新密码。").max(255, "确认密码过长。"),
  })
  .refine((value) => value.nextPassword === value.confirmPassword, {
    message: "两次输入的新密码不一致。",
    path: ["confirmPassword"],
  })
  .refine((value) => value.currentPassword !== value.nextPassword, {
    message: "新密码不能与当前密码相同。",
    path: ["nextPassword"],
  });

export const categorySchema = z.object({
  name: z.string().trim().min(1, "分类名称不能为空。").max(120, "分类名称过长。"),
  slug: z
    .string()
    .trim()
    .max(160, "Slug 过长。")
    .regex(/^[a-z0-9\u4e00-\u9fa5-]*$/i, "Slug 仅支持字母、数字、中文和短横线。")
    .optional()
    .or(z.literal("")),
  color: z
    .string()
    .trim()
    .regex(colorHexPattern, "颜色值必须是 6 位十六进制。"),
  sortOrder: z.coerce.number().int("排序必须是整数。").min(-9999).max(9999),
  page: z.coerce.number().int().min(1).default(1),
});

export const siteSchema = z.object({
  catId: z.coerce.number().int("请选择分类。").positive("请选择分类。"),
  name: z.string().trim().min(1, "站点名称不能为空。").max(160, "站点名称过长。"),
  slug: z
    .string()
    .trim()
    .max(191, "Slug 过长。")
    .regex(/^[a-z0-9._\u4e00-\u9fa5-]*$/i, "Slug 仅支持字母、数字、中文、点、下划线和短横线。")
    .optional()
    .or(z.literal("")),
  url: z
    .string()
    .trim()
    .url("请输入合法链接。")
    .refine((value) => httpUrlPattern.test(value), "仅支持 http 或 https 链接。"),
  iconUrl: optionalHttpUrl.or(z.literal("")),
  description: z.string().trim().max(500, "简介不能超过 500 字。").optional().or(z.literal("")),
  featureImage: optionalHttpUrl.or(z.literal("")),
  isFeatured: z.boolean(),
  sortOrder: z.coerce.number().int("排序必须是整数。").min(-9999).max(9999),
  isPublished: z.boolean(),
  page: z.coerce.number().int().min(1).default(1),
});

export const publicSiteApplySchema = z.object({
  catId: z.coerce.number().int("请选择分类。").positive("请选择分类。"),
  name: z.string().trim().min(1, "站点名称不能为空。").max(160, "站点名称过长。"),
  url: z
    .string()
    .trim()
    .url("请输入合法链接。")
    .refine((value) => httpUrlPattern.test(value), "仅支持 http 或 https 链接。"),
  iconUrl: optionalHttpUrl.or(z.literal("")),
  description: z.string().trim().max(500, "简介不能超过 500 字。").optional().or(z.literal("")),
});

export const userCreateSchema = z.object({
  username: z.string().trim().min(2, "用户名至少 2 个字符。").max(64, "用户名过长。"),
  email: z.string().trim().toLowerCase().email("请输入合法邮箱。").max(191, "邮箱过长。"),
  password: z.string().min(8, "密码至少需要 8 位。").max(255, "密码过长。"),
  role: z.enum(["USER", "EDITOR", "ADMIN"], { message: "角色无效。" }),
  page: z.coerce.number().int().min(1).optional(),
  q: z.string().trim().max(120).optional(),
});

export const userAccountUpdateSchema = z.object({
  userId: z.coerce.number().int("用户无效。").positive("用户无效。"),
  role: z.enum(["USER", "EDITOR", "ADMIN"], { message: "角色无效。" }),
  status: z.enum(["ACTIVE", "SUSPENDED", "DELETED"], { message: "状态无效。" }),
  page: z.coerce.number().int().min(1).optional(),
  q: z.string().trim().max(120).optional(),
});

export const userPasswordResetSchema = z.object({
  userId: z.coerce.number().int("用户无效。").positive("用户无效。"),
  nextPassword: z.string().min(8, "新密码至少需要 8 位。").max(255, "新密码过长。"),
  page: z.coerce.number().int().min(1).optional(),
  q: z.string().trim().max(120).optional(),
});

export const optionsSchema = z.object({
  siteTitle: z.string().trim().min(1, "站点标题不能为空。").max(80, "站点标题过长。"),
  siteSubtitle: z.string().trim().max(160, "站点副标题过长。"),
  siteDescription: z.string().trim().min(1, "SEO 描述不能为空。").max(180, "SEO 描述过长。"),
  siteKeywords: z.string().trim().max(300, "SEO 关键词过长。"),
  siteUrl: optionalHttpUrl.or(z.literal("")),
  siteOgImage: optionalHttpUrl.or(z.literal("")),
  uiRadius: z.coerce.number().int("圆角大小必须是整数。").min(0).max(24),
  clickBehavior: z.string().refine(isSiteClickBehavior, "站点点击行为无效。"),
  homePageSize: z.coerce.number().int("分页大小必须是整数。").min(1).max(500),
  homeFeaturedLimit: z.coerce.number().int("推广数量必须是整数。").min(0).max(100),
  footerCopyright: z
    .string()
    .trim()
    .min(1, "版权信息不能为空。")
    .max(200, "版权信息过长。"),
  footerLinks: z.string().trim().max(4000, "友情链接配置过长。"),
  navLinks: z.string().trim().max(4000, "导航链接配置过长。"),
  userRegistrationOpen: z.boolean(),
  userRequireEmailVerification: z.boolean(),
  userPublicProfiles: z.boolean(),
  userMaxBookmarks: z.coerce.number().int("书签配额必须是整数。").min(0).max(100000),
  userMaxCategories: z.coerce.number().int("分类配额必须是整数。").min(0).max(10000),
  userMaxPublicItems: z.coerce.number().int("公开配额必须是整数。").min(0).max(100000),
}).superRefine((value, ctx) => {
  const lines = value.footerLinks
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of lines) {
    const [label, href] = line.split("|").map((part) => part.trim());

    if (!label || !href) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["footerLinks"],
        message: "友情链接格式必须是 每行 名称|链接。",
      });
      return;
    }

    const parsed = z.string().url().safeParse(href);

    if (!parsed.success || !httpUrlPattern.test(href)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["footerLinks"],
        message: "友情链接必须使用合法的 http 或 https 链接。",
      });
      return;
    }
  }

  const navLines = value.navLinks
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  for (const line of navLines) {
    const [label, href] = line.split("|").map((part) => part.trim());

    if (!label || !href) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["navLinks"],
        message: "导航链接格式必须是 每行 名称|链接。",
      });
      return;
    }

    if (!httpUrlPattern.test(href) && !href.startsWith("/")) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["navLinks"],
        message: "导航链接必须使用 http(s) 地址或以 / 开头的站内路径。",
      });
      return;
    }
  }
});

const mailAddressPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const mailSettingsSchema = z
  .object({
    enabled: z.boolean(),
    host: z.string().trim().max(190, "SMTP 服务器地址过长。"),
    port: z.union([
      z.coerce.number().int("SMTP 端口必须是整数。").min(1, "SMTP 端口必须在 1-65535 之间。").max(65535, "SMTP 端口必须在 1-65535 之间。"),
      // 未启用时允许留空。
      z.literal("").transform(() => 465),
    ]),
    secure: z.boolean(),
    user: z.string().trim().max(190, "SMTP 用户名过长。"),
    password: z.string().max(255, "SMTP 密码过长。"),
    fromName: z.string().trim().max(80, "发件人名称过长。"),
    fromAddress: z.string().trim().max(190, "发件人地址过长。"),
  })
  .superRefine((value, ctx) => {
    if (!value.enabled) {
      return;
    }

    if (!value.host) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["host"],
        message: "启用邮件发送时必须填写 SMTP 服务器地址。",
      });
    }

    if (!value.fromAddress) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fromAddress"],
        message: "启用邮件发送时必须填写发件人地址。",
      });
    } else if (!mailAddressPattern.test(value.fromAddress)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fromAddress"],
        message: "发件人地址格式不正确。",
      });
    }

    // 密码留空表示沿用已保存的值，因此这里不强制要求填写。
  });

export const mailTestSchema = z.object({
  to: z.string().trim().min(1, "请输入测试收件地址。").max(190, "收件地址过长。").regex(mailAddressPattern, "收件地址格式不正确。"),
});

export const themeRouteSchema = z.object({
  theme: z.enum(["dark", "light"]),
  redirectTo: z.string().trim().default("/"),
});

export function parseLoginForm(formData: FormData) {
  return loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });
}

export function parsePasswordChangeForm(formData: FormData) {
  return passwordChangeSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    nextPassword: formData.get("nextPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
}

export function parseCategoryForm(formData: FormData) {
  return categorySchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug"),
    color: formData.get("color"),
    sortOrder: formData.get("sortOrder"),
    page: formData.get("page"),
  });
}

export function parseSiteForm(formData: FormData) {
  const url = stripUrlParams(normalizeUrl(String(formData.get("url") ?? "")));
  const iconUrl = stripUrlParams(normalizeUrl(String(formData.get("iconUrl") ?? "")));
  const featureImage = stripUrlParams(normalizeUrl(String(formData.get("featureImage") ?? "")));
  const slug = slugifySite(String(formData.get("slug") ?? ""));

  return siteSchema.safeParse({
    catId: formData.get("catId"),
    name: formData.get("name"),
    slug,
    url,
    iconUrl,
    description: formData.get("description"),
    featureImage,
    isFeatured: formData.get("isFeatured") === "on",
    sortOrder: formData.get("sortOrder") ?? "0",
    isPublished: formData.get("isPublished") === "on",
    page: formData.get("page"),
  });
}

export function parsePublicSiteApply(input: Record<string, unknown>) {
  const url = stripUrlParams(normalizeUrl(String(input.url ?? "")));
  const iconUrl = stripUrlParams(normalizeUrl(String(input.iconUrl ?? "")));

  return publicSiteApplySchema.safeParse({
    catId: input.catId,
    name: input.name,
    url,
    iconUrl,
    description: input.description,
  });
}

export function parseOptionsForm(formData: FormData) {
  const siteUrl = stripUrlParams(normalizeUrl(String(formData.get("site.url") ?? "")));
  const siteOgImage = stripUrlParams(normalizeUrl(String(formData.get("site.og_image") ?? "")));
  const footerLinks = stripLinkConfigParams(String(formData.get("footer.links") ?? ""));
  const navLinks = stripLinkConfigParams(String(formData.get("nav.links") ?? ""));

  return optionsSchema.safeParse({
    siteTitle: formData.get("site.title"),
    siteSubtitle: formData.get("site.subtitle"),
    siteDescription: formData.get("site.description"),
    siteKeywords: formData.get("site.keywords"),
    siteUrl,
    siteOgImage,
    uiRadius: formData.get("ui.radius"),
    clickBehavior: formData.get("site.click_behavior"),
    homePageSize: formData.get("home.page_size"),
    homeFeaturedLimit: formData.get("home.featured_limit"),
    footerCopyright: formData.get("footer.copyright"),
    footerLinks,
    navLinks,
    userRegistrationOpen: formData.get("user.registration_open") === "on",
    userRequireEmailVerification: formData.get("user.require_email_verification") === "on",
    userPublicProfiles: formData.get("user.public_profiles") === "on",
    userMaxBookmarks: formData.get("user.max_bookmarks"),
    userMaxCategories: formData.get("user.max_categories"),
    userMaxPublicItems: formData.get("user.max_public_items"),
  });
}

export function parseMailSettings(formData: FormData) {
  return mailSettingsSchema.safeParse({
    enabled: formData.get("mail.enabled") === "on",
    host: formData.get("mail.smtp_host") ?? "",
    port: formData.get("mail.smtp_port") ?? "",
    secure: formData.get("mail.smtp_secure") === "on",
    user: formData.get("mail.smtp_user") ?? "",
    password: formData.get("mail.smtp_password") ?? "",
    fromName: formData.get("mail.from_name") ?? "",
    fromAddress: formData.get("mail.from_address") ?? "",
  });
}

export function parseMailTestForm(formData: FormData) {
  return mailTestSchema.safeParse({
    to: formData.get("to"),
  });
}

export function parseUserCreateForm(formData: FormData) {
  return userCreateSchema.safeParse({
    username: formData.get("username"),
    email: formData.get("email"),
    password: formData.get("password"),
    role: formData.get("role"),
    page: formData.get("page"),
    q: formData.get("q"),
  });
}

export function parseUserAccountUpdateForm(formData: FormData) {
  return userAccountUpdateSchema.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
    status: formData.get("status"),
    page: formData.get("page"),
    q: formData.get("q"),
  });
}

export function parseUserPasswordResetForm(formData: FormData) {
  return userPasswordResetSchema.safeParse({
    userId: formData.get("userId"),
    nextPassword: formData.get("nextPassword"),
    page: formData.get("page"),
    q: formData.get("q"),
  });
}

export function readOptionalString(value: unknown) {
  return toOptionalString(value);
}

export function readOptionalNumber(value: unknown) {
  return toOptionalNumber(value);
}
