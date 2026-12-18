import { saveOptionsAction } from "@/app/admin/options/actions";
import { buildCurrentOptions } from "@/app/admin/options/schema";
import { AdminFeedback } from "@/components/admin-feedback";
import { AdminPageHeader } from "@/components/admin-page-header";
import { AdminSettingsTabs, type SettingsTab } from "@/components/admin-settings-tabs";
import { Checkbox } from "@/components/checkbox";
import { SubmitButton } from "@/components/submit-button";
import { requireAdmin } from "@/lib/auth";
import { getOptionsMap, parseFooterLinks, parseNavLinks } from "@/lib/options";

export default async function AdminOptionsPage({
  searchParams,
}: {
  searchParams: Promise<{ success?: string; error?: string; tab?: string }>;
}) {
  await requireAdmin();

  const params = await searchParams;
  const storedOptions = await getOptionsMap();
  const successMessage = params.success?.trim();
  const errorMessage = params.error?.trim();
  const currentOptions = buildCurrentOptions(storedOptions);
  const footerLinks = parseFooterLinks(currentOptions["footer.links"]);
  const navLinks = parseNavLinks(currentOptions["nav.links"]);
  const mailEnabled = currentOptions["mail.enabled"] === "true";
  const hasMailPassword = !!currentOptions["mail.smtp_password"];
  const registrationOpen = currentOptions["user.registration_open"] === "true";
  const requireEmailVerification = currentOptions["user.require_email_verification"] === "true";
  const publicProfiles = currentOptions["user.public_profiles"] === "true";

  const tabs: SettingsTab[] = [
    {
      id: "site",
      label: "站点基础",
      hint: "展示、交互与界面风格",
      content: (
        <div className="admin-settings-grid">
          <label className="admin-field">
            <span>站点标题</span>
            <input
              className="input"
              name="site.title"
              defaultValue={currentOptions["site.title"]}
            />
          </label>
          <label className="admin-field lg:col-span-2">
            <span>站点副标题</span>
            <input
              className="input"
              name="site.subtitle"
              defaultValue={currentOptions["site.subtitle"]}
            />
          </label>
          <label className="admin-field">
            <span>圆角大小</span>
            <input
              className="input"
              name="ui.radius"
              type="number"
              min="0"
              max="24"
              step="1"
              defaultValue={currentOptions["ui.radius"]}
            />
          </label>
          <label className="admin-field">
            <span>前台分页大小</span>
            <input
              className="input"
              name="home.page_size"
              type="number"
              min="1"
              max="500"
              step="1"
              defaultValue={currentOptions["home.page_size"]}
            />
          </label>
          <label className="admin-field">
            <span>推广展示数量</span>
            <input
              className="input"
              name="home.featured_limit"
              type="number"
              min="0"
              max="100"
              step="1"
              defaultValue={currentOptions["home.featured_limit"]}
            />
          </label>
        </div>
      ),
    },
    {
      id: "seo",
      label: "搜索与分享",
      hint: "用于 metadata / Open Graph",
      content: (
        <div className="admin-settings-grid">
          <label className="admin-field">
            <span>站点公开地址</span>
            <input
              className="input"
              name="site.url"
              placeholder="https://example.com"
              defaultValue={currentOptions["site.url"]}
            />
          </label>
          <label className="admin-field">
            <span>分享封面图</span>
            <input
              className="input"
              name="site.og_image"
              placeholder="https://example.com/og.jpg"
              defaultValue={currentOptions["site.og_image"]}
            />
          </label>
          <label className="admin-field lg:col-span-2">
            <span>SEO 描述</span>
            <textarea
              className="input min-h-24 resize-y"
              name="site.description"
              defaultValue={currentOptions["site.description"]}
            />
          </label>
          <label className="admin-field lg:col-span-2">
            <span>SEO 关键词</span>
            <input
              className="input"
              name="site.keywords"
              defaultValue={currentOptions["site.keywords"]}
            />
            <small className="admin-settings-note">用英文逗号或中文逗号分隔</small>
          </label>
        </div>
      ),
    },
    {
      id: "mail",
      label: "邮件发送",
      hint: mailEnabled ? "SMTP 已启用" : "SMTP 未启用",
      content: (
        <div className="admin-settings-grid">
          <div className="admin-field lg:col-span-2 flex flex-wrap items-center gap-4">
            <Checkbox
              name="mail.enabled"
              defaultChecked={mailEnabled}
              label="启用邮件发送"
            />
            <Checkbox
              name="mail.smtp_secure"
              defaultChecked={currentOptions["mail.smtp_secure"] === "true"}
              label="使用 SSL/TLS（465 端口）"
            />
          </div>
          <label className="admin-field">
            <span>SMTP 服务器</span>
            <input
              className="input"
              name="mail.smtp_host"
              placeholder="smtp.example.com"
              defaultValue={currentOptions["mail.smtp_host"]}
            />
          </label>
          <label className="admin-field">
            <span>SMTP 端口</span>
            <input
              className="input"
              name="mail.smtp_port"
              type="number"
              min="1"
              max="65535"
              step="1"
              defaultValue={currentOptions["mail.smtp_port"]}
            />
          </label>
          <label className="admin-field">
            <span>SMTP 用户名</span>
            <input
              className="input"
              name="mail.smtp_user"
              autoComplete="off"
              placeholder="noreply@example.com"
              defaultValue={currentOptions["mail.smtp_user"]}
            />
          </label>
          <label className="admin-field">
            <span>SMTP 密码 / 授权码</span>
            <input
              className="input"
              name="mail.smtp_password"
              type="password"
              autoComplete="new-password"
              placeholder={hasMailPassword ? "已保存，留空保持不变" : ""}
            />
            <small className="admin-settings-note">
              出于安全考虑不回显，留空时沿用已保存的值
            </small>
          </label>
          <label className="admin-field">
            <span>发件人名称</span>
            <input
              className="input"
              name="mail.from_name"
              placeholder="BirdNav"
              defaultValue={currentOptions["mail.from_name"]}
            />
          </label>
          <label className="admin-field">
            <span>发件人地址</span>
            <input
              className="input"
              name="mail.from_address"
              placeholder="noreply@example.com，留空时使用 SMTP 用户名"
              defaultValue={currentOptions["mail.from_address"]}
            />
          </label>
          <label className="admin-field lg:col-span-2">
            <span>测试收件地址</span>
            <input
              className="input"
              name="to"
              placeholder="you@example.com"
            />
            <small className="admin-settings-note">
              仅「发送测试邮件」使用
            </small>
          </label>
          <div className="admin-settings-submit-actions lg:col-span-2">
            <SubmitButton
              className="button-secondary"
              name="intent"
              value="verify"
              loadingText="验证中..."
            >
              验证 SMTP 连接
            </SubmitButton>
            <SubmitButton
              className="button-secondary"
              name="intent"
              value="test"
              loadingText="发送中..."
            >
              发送测试邮件
            </SubmitButton>
          </div>
        </div>
      ),
    },
    {
      id: "users",
      label: "用户系统",
      hint: registrationOpen ? "注册已开放" : "注册已关闭",
      content: (
        <div className="admin-settings-grid">
          <div className="admin-field lg:col-span-2 flex flex-wrap items-center gap-4">
            <Checkbox name="user.registration_open" defaultChecked={registrationOpen} label="开放注册" />
            <Checkbox
              name="user.require_email_verification"
              defaultChecked={requireEmailVerification}
              label="必须邮箱验证"
            />
            <Checkbox
              name="user.public_profiles"
              defaultChecked={publicProfiles}
              label="允许公开个人页"
            />
          </div>
          <label className="admin-field">
            <span>书签配额</span>
            <input
              className="input"
              name="user.max_bookmarks"
              type="number"
              min="0"
              step="1"
              defaultValue={currentOptions["user.max_bookmarks"]}
            />
          </label>
          <label className="admin-field">
            <span>分类配额</span>
            <input
              className="input"
              name="user.max_categories"
              type="number"
              min="0"
              step="1"
              defaultValue={currentOptions["user.max_categories"]}
            />
          </label>
          <label className="admin-field">
            <span>公开条目配额</span>
            <input
              className="input"
              name="user.max_public_items"
              type="number"
              min="0"
              step="1"
              defaultValue={currentOptions["user.max_public_items"]}
            />
          </label>
          <small className="admin-settings-note lg:col-span-2">
            配额是每个用户的默认上限；0 表示不允许新增。邮箱验证关闭时，注册后即可登录。
          </small>
        </div>
      ),
    },
    {
      id: "nav",
      label: "顶部导航",
      hint: "自定义菜单",
      content: (
        <div className="admin-settings-grid">
          <label className="admin-field lg:col-span-2">
            <span>自定义导航</span>
            <textarea
              className="input min-h-24 resize-y"
              name="nav.links"
              defaultValue={currentOptions["nav.links"]}
            />
            <small className="admin-settings-note">
              每行格式：名称|链接；支持 http(s) 外链与 / 开头的站内路径
            </small>
          </label>
        </div>
      ),
    },
    {
      id: "footer",
      label: "页脚内容",
      hint: `${footerLinks.length} 条友情链接`,
      content: (
        <div className="admin-settings-grid">
          <label className="admin-field lg:col-span-2">
            <span>版权信息</span>
            <input
              className="input"
              name="footer.copyright"
              defaultValue={currentOptions["footer.copyright"]}
            />
          </label>
          <label className="admin-field lg:col-span-2">
            <span>友情链接</span>
            <textarea
              className="input min-h-36 resize-y"
              name="footer.links"
              defaultValue={currentOptions["footer.links"]}
            />
            <small className="admin-settings-note">每行格式：名称|链接</small>
          </label>
        </div>
      ),
    },
  ];

  return (
    <>
      <AdminPageHeader
        eyebrow="Options"
        title="基础配置"
        description="控制前台展示、搜索分享、顶部导航与 footer 文案。"
        meta={
          <>
            <span>{currentOptions["site.title"]}</span>
            <span>SEO ready</span>
            <span>radius {currentOptions["ui.radius"]}px</span>
            <span>home {currentOptions["home.page_size"]}</span>
            <span>featured {currentOptions["home.featured_limit"]}</span>
            <span>{footerLinks.length} footer links</span>
            <span>{navLinks.length} nav links</span>
          </>
        }
      />

      <AdminFeedback success={successMessage} error={errorMessage} />

      <form action={saveOptionsAction} className="admin-settings-shell">
        <input
          type="hidden"
          name="site.click_behavior"
          value={currentOptions["site.click_behavior"]}
        />
        <AdminSettingsTabs tabs={tabs} initialTab={params.tab} />
        <div className="admin-settings-submit-actions">
          <SubmitButton
            className="button-primary"
            name="intent"
            value="save"
            loadingText="保存中..."
          >
            保存配置
          </SubmitButton>
        </div>
      </form>
    </>
  );
}
