import { PermissionFlagsBits } from 'discord.js';

export function memberHasRole(member, roleId) {
  if (!member || !roleId) return false;
  if (member.roles?.cache?.has) return member.roles.cache.has(roleId);
  if (Array.isArray(member.roles)) return member.roles.includes(roleId);
  return false;
}

function memberHasPermission(member, permission) {
  if (!member?.permissions) return false;
  if (typeof member.permissions.has === 'function') return member.permissions.has(permission);
  if (typeof member.permissions === 'string') {
    return (BigInt(member.permissions) & permission) === permission;
  }
  return false;
}

export function hasStaffAccess(member, config) {
  if (!member) return false;

  if (memberHasPermission(member, PermissionFlagsBits.Administrator)) return true;
  if (memberHasPermission(member, PermissionFlagsBits.ManageGuild)) return true;

  return memberHasRole(member, config.roles?.staff);
}

export function getWhitelistRole(guild, config) {
  const roleId = config.roles?.whitelist;
  if (!roleId) return null;
  return guild.roles.cache.get(roleId) ?? null;
}

export function checkRoleHierarchy(guild, role) {
  const me = guild.members.me;

  if (!me) return '❌ No pude comprobar los permisos del bot.';
  if (!role) return '❌ El rol de WL no existe o no está configurado.';
  if (role.id === guild.id) return '❌ No puedes usar @everyone como rol de WL.';
  if (role.managed) return '❌ Ese rol lo gestiona una integración y no se puede asignar manualmente.';
  if (!me.permissions.has(PermissionFlagsBits.ManageRoles)) {
    return '❌ Al bot le falta el permiso **Gestionar roles**.';
  }
  if (me.roles.highest.position <= role.position) {
    return '❌ El rol del bot debe estar **por encima** del rol de WL en la jerarquía de roles.';
  }

  return null;
}
