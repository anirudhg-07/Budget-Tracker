export const checkEmail = (email: string) => (/^\S+@\S+\.\S+$/.test(email.trim()) ? undefined : 'Enter a valid email address')

export const checkPassword = (password: string) =>
  password.length < 8 ? 'Use at least 8 characters'
    : !/\p{L}/u.test(password) || !/\d/.test(password) ? 'Use at least one letter and one number' : undefined
