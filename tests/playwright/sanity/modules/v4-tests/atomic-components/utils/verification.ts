import { expect, Page, test } from '@playwright/test';
import EditorSelectors from '../../../../../selectors/editor-selectors';
import { timeouts } from '../../../../../config/timeouts';

interface PropEntry {
	originalPropLabel: string;
	overridablePropLabel: string;
}

interface VerifyPropsAreOverridableParams {
	page: Page;
	expectedPropsCount: number;
	props: PropEntry[];
}

interface VerifyPropsAreNotOverridableParams {
	page: Page;
	expectedPropsCount: number;
	props: PropEntry[];
	checkPropertiesPanelOnly?: boolean;
}

export const verifyPropsAreOverridable = async ( {
	page,
	expectedPropsCount,
	props,
}: VerifyPropsAreOverridableParams ): Promise< void > => {
	await test.step( 'Verify overridable prop indicators are active', async () => {
		for ( const { originalPropLabel } of props ) {
			const fieldRow = page.locator( 'label', { hasText: originalPropLabel } ).locator( '..' );
			await expect( fieldRow.locator( EditorSelectors.components.overridableIndicatorActive ) ).toBeVisible( { timeout: timeouts.longAction } );
		}
	} );

	await verifyPropertiesBadgeCount( page, expectedPropsCount );

	await test.step( 'Verify props appear in component properties panel', async () => {
		await openComponentPropertiesPanel( page );

		const componentPropertyItems = page.locator( EditorSelectors.components.componentPropertyItem );
		await expect( componentPropertyItems ).toHaveCount( expectedPropsCount );

		for ( const { overridablePropLabel } of props ) {
			await expect( componentPropertyItems.filter( { hasText: overridablePropLabel } ) ).toBeVisible();
		}

		await closeComponentPropertiesPanel( page );
	} );
};

export const verifyPropsAreNotOverridable = async ( {
	page,
	expectedPropsCount,
	props,
	checkPropertiesPanelOnly = false,
}: VerifyPropsAreNotOverridableParams ): Promise< void > => {
	if ( ! checkPropertiesPanelOnly ) {
		await test.step( 'Verify overridable prop indicators are inactive', async () => {
			for ( const { originalPropLabel } of props ) {
				const fieldRow = page.locator( 'label', { hasText: originalPropLabel } ).locator( '..' );
				await expect( fieldRow.locator( EditorSelectors.components.overridableIndicator ) ).toBeVisible( { timeout: timeouts.longAction } );
				await expect( fieldRow.locator( EditorSelectors.components.overridableIndicatorActive ) ).toBeHidden();
			}
		} );
	}

	await verifyPropertiesBadgeCount( page, expectedPropsCount );

	await test.step( 'Verify props are not displayed in component properties panel', async () => {
		await openComponentPropertiesPanel( page );

		const componentPropertyItems = page.locator( EditorSelectors.components.componentPropertyItem );
		await expect( componentPropertyItems ).toHaveCount( expectedPropsCount );

		for ( const { overridablePropLabel } of props ) {
			await expect( componentPropertyItems.filter( { hasText: overridablePropLabel } ) ).toBeHidden();
		}

		await closeComponentPropertiesPanel( page );
	} );
};

const verifyPropertiesBadgeCount = async ( page: Page, expectedPropsCount: number ): Promise< void > => {
	await test.step( `Verify properties badge shows count of ${ expectedPropsCount }`, async () => {
		const componentPropertiesBadge = page.locator( EditorSelectors.components.componentPropertiesBadge );
		await expect( componentPropertiesBadge ).toContainText( String( expectedPropsCount ) );
	} );
};

const openComponentPropertiesPanel = async ( page: Page ): Promise< void > => {
	const componentPropertiesPanelButton = page.locator( EditorSelectors.components.componentPropertiesPanelButton );
	await componentPropertiesPanelButton.click();

	const componentPropertiesPanel = page.locator( EditorSelectors.components.componentPropertiesPanel );
	await expect( componentPropertiesPanel ).toBeVisible( { timeout: timeouts.longAction } );
};

const closeComponentPropertiesPanel = async ( page: Page ): Promise< void > => {
	const closeComponentPropertyPanelButton = page.locator( EditorSelectors.components.closeComponentPropertyPanelButton );
	await closeComponentPropertyPanelButton.click();
};
