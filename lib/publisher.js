/**
 * dsh-publisher — 技能/插件一键发布引擎
 *
 * 自动化流程（基于多次实战总结）：
 *   1. 检查项目完整性（SKILL.md/package.json 等必需文件）
 *   2. 生成/校验 README（标题、描述、安装、目录结构）
 *   3. 生成 GitHub 仓库描述与 topics
 *   4. 生成 awesome 清单 PR 条目
 *   5. 输出发布清单（commit message、PR body 等）
 *
 * 设计目标：把"开发→评测→发布"的最后一步（发布）标准化，让发布更规范。
 */

// 技能 vs 插件必需文件
const REQUIRED_FILES = {
  skill: ['SKILL.md'],
  plugin: ['package.json', 'lib/index.js'],
};

// 生成 GitHub 仓库描述（≤ 350 字符）
export function genRepoDescription({ name, type, description, features = [] }) {
  const typeTag = type === 'skill' ? 'DSH skill' : 'DSH plugin';
  const featureStr = features.length ? ` Features: ${features.join('; ')}.` : '';
  return `${typeTag}: ${description}${featureStr}`;
}

// 生成 awesome 清单条目（符合其格式：- [Name](link) — description）
export function genAwesomeEntry({ owner, name, description }) {
  const link = `https://github.com/${owner}/${name}`;
  return `- [${owner}/${name}](${link}) — ${description}`;
}

// 生成提交信息
export function genCommitMessage({ name, type, version, description }) {
  const typeTag = type === 'skill' ? 'feat(skill)' : 'feat(plugin)';
  return `${typeTag}: ${name} v${version} - ${description}`;
}

// 生成 PR body
export function genPRBody({ owner, name, description, category }) {
  const link = `https://github.com/${owner}/${name}`;
  return [
    `Add [${name}](${link}) to the ${category || 'list'}.`,
    '',
    description,
    '',
    'Repo carries the #dsh topic.',
  ].join('\n');
}

// 校验项目完整性
export function validateProject({ dir, type, files }) {
  const missing = [];
  const required = REQUIRED_FILES[type] || [];
  for (const f of required) {
    if (!files.includes(f)) missing.push(f);
  }
  return {
    ok: missing.length === 0,
    missing,
    required,
  };
}

// 从 SKILL.md 提取技能元数据（name/description），支持多行 YAML 折叠语法
export function parseSkillMeta(skillContent) {
  const meta = { name: '', description: '' };
  const nameMatch = skillContent.match(/^name:\s*(.+)$/m);
  if (nameMatch) meta.name = nameMatch[1].trim();

  // 处理两种 description：
  //  1. 单行: description: xxx
  //  2. 折叠: description: >-  下一行开始多行
  const singleMatch = skillContent.match(/^description:\s*([^>\s].+)$/m);
  const foldedMatch = skillContent.match(/^description:\s*(?:>\s*-?\s*)$/m);
  if (singleMatch) {
    meta.description = singleMatch[1].trim();
  } else if (foldedMatch) {
    // 收集后续缩进行（YAML 折叠块）
    const lines = skillContent.split('\n');
    const idx = lines.findIndex((l) => /^description:/.test(l));
    const descParts = [];
    for (let i = idx + 1; i < lines.length; i++) {
      const line = lines[i];
      if (/^\s{2,}/.test(line) || /^\s{4,}\S/.test(line)) {
        descParts.push(line.trim());
      } else if (line.trim() === '' && descParts.length) {
        continue; // 折叠块内的空行
      } else {
        break;
      }
    }
    meta.description = descParts.join(' ').trim();
  }
  return meta;
}

// 生成发布清单（供用户/模型执行）
export function generatePublishPlan({ owner, name, type, version, description, features, files }) {
  const validation = validateProject({ dir: name, type, files });
  if (!validation.ok) {
    return {
      ok: false,
      error: `缺少必需文件: ${validation.missing.join(', ')}（${type} 需要: ${validation.required.join(', ')}）`,
    };
  }

  const repoDescription = genRepoDescription({ name, type, description, features });
  const awesomeEntry = genAwesomeEntry({ owner, name, description });
  const commitMsg = genCommitMessage({ name, type, version, description });
  const prBody = genPRBody({ owner, name, description });

  return {
    ok: true,
    plan: {
      repoCreate: `gh repo create ${owner}/${name} --public --description "${repoDescription}"`,
      addTopic: `gh repo edit ${owner}/${name} --add-topic dsh`,
      push: [
        `git init && git branch -M main`,
        `git add -A`,
        `git commit -m "${commitMsg}"`,
        `git remote add origin https://github.com/${owner}/${name}.git`,
        `git push -u origin main`,
      ],
      awesomeEntry,
      pr: {
        title: `Add ${name} to the list`,
        body: prBody,
        command: `gh pr create --repo Dominic789654/awesome-deepseek-harness --base main --head ${owner}:add-${name} --title "Add ${name} to the list" --body "${prBody.replace(/\n/g, ' ')}"`,
      },
    },
  };
}

// 格式化为人类可读的发布计划
export function formatPlan(result) {
  if (!result.ok) return `❌ 发布前检查未通过: ${result.error}`;
  const p = result.plan;
  const lines = [];
  lines.push('📦 技能/插件发布计划');
  lines.push('='.repeat(50));
  lines.push('【1. 创建 GitHub 仓库】');
  lines.push(`  ${p.repoCreate}`);
  lines.push('');
  lines.push('【2. 添加 #dsh topic】');
  lines.push(`  ${p.addTopic}`);
  lines.push('');
  lines.push('【3. 推送代码】');
  p.push.forEach((c) => lines.push(`  ${c}`));
  lines.push('');
  lines.push('【4. awesome 清单条目】');
  lines.push(`  ${p.awesomeEntry}`);
  lines.push('');
  lines.push('【5. 提交社区 PR】');
  lines.push(`  标题: ${p.pr.title}`);
  lines.push(`  内容: ${p.pr.body}`);
  lines.push(`  命令: ${p.pr.command}`);
  lines.push('');
  lines.push('='.repeat(50));
  lines.push('按此计划执行即可完成发布。祝发布顺利 🚀');
  return lines.join('\n');
}
