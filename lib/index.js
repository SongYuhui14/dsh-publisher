/**
 * dsh-publisher — 技能/插件一键发布助手（Host 端入口）
 *
 * 把"开发→评测→发布"流程的最后一步标准化：
 *   检查完整性 → 生成 README 要点 → 生成仓库描述/条目 → 输出发布计划
 */

import { generatePublishPlan, formatPlan, parseSkillMeta } from './publisher.js';

export const name = 'dsh-publisher';
export const inject = {
  optional: ['agent'],
};

export function apply(ctx) {
  const handlePublish = async (args = {}) => {
    const { owner, name, type = 'skill', version = '0.1.0', description = '', features = [], files = [] } = args;

    if (!owner || !name) {
      return '请提供 owner（GitHub 用户名）和 name（技能/插件名）。';
    }

    // 如果提供 SKILL.md 内容，自动提取元数据
    let finalDescription = description;
    if (args.skillContent) {
      const meta = parseSkillMeta(args.skillContent);
      if (meta.name) name = meta.name || name;
      if (meta.description && !finalDescription) finalDescription = meta.description;
    }

    const result = generatePublishPlan({
      owner, name, type, version,
      description: finalDescription || name,
      features, files,
    });

    return formatPlan(result);
  };

  ctx.tool?.(
    'publish-skill-plan',
    {
      description:
        '生成技能/插件的发布计划：检查完整性、生成仓库描述、awesome 清单条目、提交 PR 的命令。用户提到"发布技能"、"发布插件"、"上架"、"提交PR"时调用。参数: owner, name, type(skill/plugin), version, description, features, files。',
    },
    async (args) => handlePublish(args),
  );

  ctx.command?.('publish-plan <name>', '生成技能/插件发布计划', async (_, name, args) => {
    return handlePublish({ ...(args || {}), name });
  });
}
