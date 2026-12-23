import type { WorkBuddyCloudClient } from '@tencent-ai/workbuddy-cloud-sdk';
import { CLOUD_PUBLIC_CONFIG } from './cloud-config';

// 云端客户端：全站共用一个实例，初始化只发生一次。
// 客户端用动态 import 按需加载 —— 未被云服务托管的站点（GitHub Pages）不会下载 SDK。
// 初始化参数全部来自 publicConfig（CLOUD_PUBLIC_CONFIG），不读 location、env 或其它来源。

let clientPromise: Promise<WorkBuddyCloudClient> | null = null;

export function getCloud(): Promise<WorkBuddyCloudClient> {
  if (!clientPromise) {
    clientPromise = import('@tencent-ai/workbuddy-cloud-sdk')
      .then(({ createWorkBuddyCloud }) =>
        createWorkBuddyCloud({
          endpoint: CLOUD_PUBLIC_CONFIG.endpoint,
          oauthRelayBaseUrl: CLOUD_PUBLIC_CONFIG.oauthRelayBaseUrl,
          publishableKey: CLOUD_PUBLIC_CONFIG.publishableKey,
        }),
      )
      .catch((err) => {
        clientPromise = null;
        throw err;
      });
  }
  return clientPromise;
}

let available: boolean | null = null;

/**
 * 当前页面是否处于云服务可用的环境：
 * - WorkBuddy 托管的发布域名（与 publicConfig.endpoint 同源）
 * - 本地预览（localhost / 127.0.0.1，服务端允许回环来源，方便开发调试）
 * GitHub Pages 等其它来源会被数据面拒绝（Origin 不匹配），直接走本地静态索引。
 */
export function cloudAvailable(): boolean {
  if (available !== null) return available;
  const host = window.location.hostname;
  const origin = window.location.origin;
  let ok = false;
  try {
    ok = origin === new URL(CLOUD_PUBLIC_CONFIG.endpoint).origin;
  } catch {
    ok = false;
  }
  available = ok || host === 'localhost' || host === '127.0.0.1';
  return available;
}

/** 给云端请求加超时，避免网络卡住时界面一直停在“加载中” */
export function withTimeout<T>(promise: Promise<T>, ms = 7000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(`cloud request timed out after ${ms}ms`)), ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}
