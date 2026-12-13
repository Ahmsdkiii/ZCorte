/**
 * Shared validation patterns for Indonesian mobile phone numbers and postal codes.
 * Single source of truth across validators, Server Actions, and client ViewModels.
 */
export const ID_PHONE_REGEX = /^(\+62|62|0)8[0-9]{8,12}$/;
export const ID_POSTAL_CODE_REGEX = /^\d{5}$/;
