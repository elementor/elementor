import { errors, Page, TestInfo } from '@playwright/test';
import ApiRequests from '../../../assets/api-requests';
import EditorPage from '../../../pages/editor-page';
import WpAdminPage from '../../../pages/wp-admin-page';
import { timeouts } from '../../../config/timeouts';

const openEditorPage = async ( wpAdmin: WpAdminPage, retryOnTimeout: boolean ): Promise<EditorPage> => {
	try {
		return await wpAdmin.openNewPage();
	} catch ( error ) {
		if ( ! retryOnTimeout || ! ( error instanceof errors.TimeoutError ) ) {
			throw error;
		}

		return await wpAdmin.openNewPage();
	}
};

export const getInSettingsTab = async (
	page: Page,
	testInfo: TestInfo,
	apiRequests: ApiRequests,
	innerPanel: string,
	styleguideOpen: boolean,
	retryEditorOpenOnTimeout: boolean = false,
) => {
	const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
	const editor = await openEditorPage( wpAdmin, retryEditorOpenOnTimeout );
	page.setDefaultTimeout( timeouts.longAction );

	await page.evaluate( ( isOpen ) => $e.run( 'document/elements/settings', {
		container: elementor.settings.editorPreferences.getEditedView().getContainer(),
		settings: {
			enable_styleguide_preview: isOpen ? 'yes' : '',
		},
		options: {
			external: true,
		},
	} ), styleguideOpen );

	await page.waitForTimeout( 3000 );

	await Promise.all( [
		page.waitForResponse( '/wp-admin/admin-ajax.php' ),
		editor.openSiteSettings( innerPanel ),
	] );

	await page.waitForTimeout( 1000 );

	return { editor };
};
