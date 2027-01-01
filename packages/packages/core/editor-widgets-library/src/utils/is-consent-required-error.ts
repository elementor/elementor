const CONSENT_REQUIRED_CODE = 'widgets_library_consent_required';

type ErrorWithCode = {
	response?: { data?: { code?: string } };
};

export const isConsentRequiredError = ( error: unknown ) =>
	( error as ErrorWithCode | null )?.response?.data?.code === CONSENT_REQUIRED_CODE;
