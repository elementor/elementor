import { Locator, Page } from '@playwright/test';

export const getSelectImageButton = ( page: Page ): Locator =>
	page.getByRole( 'button', {
		name: 'Select',
		exact: true,
	} );
