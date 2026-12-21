import { expect } from '@playwright/test';
import { parallelTest as test } from '../../../../../../../../parallelTest';
import { timeouts } from '../../../../../../../../config/timeouts';
import EditorPage from '../../../../../../../../pages/editor-page';
import WpAdminPage from '../../../../../../../../pages/wp-admin-page';
import FavoriteWidgetsHelper from './helpers';
import NotificationsHelpers from '../../../../../../../assets/js/editor/utils/notifications/helpers';

const editorNavigationTimeout = timeouts.longAction * 2;

async function openNewPageWithEditorLoadRetry( wpAdmin: WpAdminPage ): Promise<EditorPage> {
	await wpAdmin.createNewPostWithAPI();
	await wpAdmin.page.waitForLoadState( 'load', { timeout: editorNavigationTimeout } );

	const waitForEditorReady = async () => {
		await wpAdmin.waitForPanel();
		await wpAdmin.closeAnnouncementsIfVisible();
	};

	try {
		await waitForEditorReady();
	} catch {
		await wpAdmin.page.reload( { waitUntil: 'load', timeout: editorNavigationTimeout } );
		await waitForEditorReady();
	}

	return new EditorPage( wpAdmin.page, wpAdmin.testInfo );
}

test.describe( 'Favorite widgets', () => {
	test( 'Add favorite', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );

		const editor = await openNewPageWithEditorLoadRetry( wpAdmin );

		const favoriteToAdd = 'Button';

		const favoriteWidgets = new FavoriteWidgetsHelper( page );
		await favoriteWidgets.add( favoriteToAdd );

		const expectFavoriteVisible = async () => {
			await expect( page.locator( `#elementor-panel-category-favorites >> text="${ favoriteToAdd }"` ) )
				.toBeVisible();
		};

		// Validate that an indication toast appears
		const notifications = new NotificationsHelpers( page );
		await notifications.waitForToast( 'Added' );

		await expectFavoriteVisible();

		await page.waitForTimeout( 1000 );

		await page.reload();
		await editor.waitForPanelToLoad();

		await expectFavoriteVisible();

		await favoriteWidgets.remove( favoriteToAdd );
	} );
} );
