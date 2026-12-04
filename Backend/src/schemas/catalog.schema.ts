import { z } from 'zod';

const SAFE_STRING_REGEX = /^[\p{L}\p{N}\s.,@%/\-_()]+$/u;
const SAFE_STRING_MSG = 'Input contains invalid symbols. Only letters, numbers, and (.,@%/-_()) are allowed';
const safeString = z.string().regex(SAFE_STRING_REGEX, SAFE_STRING_MSG);

export const createDepartmentSchema = z.object({
  body: z.object({
    code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,15}$/, 'رمز القسم يجب أن يكون أحرفاً إنجليزية أو أرقاماً (2-15 خانة)'),
    numericCode: z.string().trim().regex(/^\d{1,6}$/, 'الرمز الرقمي يجب أن يكون أرقاماً').optional(),
    name: safeString.min(2, 'اسم القسم مطلوب').max(120, 'اسم القسم طويل جداً'),
    college: safeString.min(2).max(120).optional(),
    defaultTuition: z.coerce.number().min(0).max(200000).optional(),
    isActive: z.boolean().optional(),
  }).strict(),
});

export const updateDepartmentSchema = z.object({
  body: z.object({
    code: z.string().trim().regex(/^[A-Za-z0-9_-]{2,15}$/, 'رمز القسم غير صالح').optional(),
    numericCode: z.string().trim().regex(/^\d{1,6}$/, 'الرمز الرقمي غير صالح').optional(),
    name: safeString.min(2).max(120).optional(),
    college: safeString.min(2).max(120).optional(),
    defaultTuition: z.coerce.number().min(0).max(200000).optional(),
    isActive: z.boolean().optional(),
  }).strict(),
});

export const createRoomSchema = z.object({
  body: z.object({
    id: z.string().trim().regex(/^[A-Za-z0-9_-]{2,30}$/).optional(),
    name: safeString.min(2, 'اسم القاعة مطلوب').max(120, 'اسم القاعة طويل جداً'),
    building: safeString.min(2).max(100).optional(),
    capacity: z.coerce.number().int().min(1).max(1000),
    type: z.enum(['hall', 'classroom', 'lab']).optional(),
    isActive: z.boolean().optional(),
  }).strict(),
});

export const updateRoomSchema = z.object({
  body: z.object({
    name: safeString.min(2).max(120).optional(),
    building: safeString.min(2).max(100).optional(),
    capacity: z.coerce.number().int().min(1).max(1000).optional(),
    type: z.enum(['hall', 'classroom', 'lab']).optional(),
    isActive: z.boolean().optional(),
  }).strict(),
});

export const createSemesterSchema = z.object({
  body: z.object({
    name: safeString.min(2, 'اسم الفصل الدراسي مطلوب').max(60),
    isDefault: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }).strict(),
});

export const updateSemesterSchema = z.object({
  body: z.object({
    name: safeString.min(2).max(60).optional(),
    isDefault: z.boolean().optional(),
    isActive: z.boolean().optional(),
  }).strict(),
});
