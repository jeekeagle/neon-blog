// 云服务公开配置：原样取自 WorkBuddy 云服务激活返回的 publicConfig。
// endpoint / publishableKey 只用于标识属于哪个应用，本身不携带任何权限；
// 真正的边界由服务端（Origin 精确匹配 + RLS）决定。可安全地随前端产物发布。
// 若要更换应用环境，只改这里，不要在业务代码里另写一份。

export const CLOUD_PUBLIC_CONFIG = {
  resourceId: 'wbcs_KRGE3VV52ZevSRUuioirPh',
  endpoint: 'https://neon-notes.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_WZPWRhXYzn8aKQ81OPN6HW_ZyF5oLdQhGx58FmpT085JcjiWo6pmcRu',
} as const;
