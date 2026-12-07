import { expect, type Download, type Locator, type Page } from '@playwright/test';
import * as path from 'path';
import EditorPage from '../../../../pages/editor-page';
import { timeouts } from '../../../../config/timeouts';

export type ConflictStrategy = 'keep' | 'replace';

export default class DesignSystemPage {
	private readonly page: Page;

	constructor( page: Page ) {
		this.page = page;
	}

	get toolbarButton(): Locator {
		return this.page.getByRole( 'button', { name: 'Design System', exact: true } );
	}

	get panel(): Locator {
		return this.page.locator( '#elementor-panel' );
	}

	get panelHeading(): Locator {
		return this.panel.getByRole( 'heading', { level: 2, name: 'Design system' } );
	}

	get homeList(): Locator {
		return this.panel.getByRole( 'list', { name: 'Design system sections' } );
	}

	get variablesHomeItem(): Locator {
		return this.panel.getByRole( 'button', { name: 'Variables', exact: true } );
	}

	get classesHomeItem(): Locator {
		return this.panel.getByRole( 'button', { name: 'Classes', exact: true } );
	}

	get defaultStylesHomeItem(): Locator {
		return this.panel.getByRole( 'button', { name: 'Default styles', exact: true } );
	}

	get atomicElementsPanelHeading(): Locator {
		return this.panel.getByRole( 'heading', { level: 2, name: 'Add', exact: true } );
	}

	getSidebarRailButton( name: string ): Locator {
		return this.page.getByRole( 'complementary', { name: 'Editor sidebar' } ).getByRole( 'button', { name, exact: true } );
	}

	get closeButton(): Locator {
		return this.panel.getByRole( 'button', { name: 'Close' } );
	}

	get addVariableButton(): Locator {
		return this.panel.getByRole( 'button', { name: 'Add variable' } );
	}

	get variablesEmptyState(): Locator {
		return this.panel.getByText( 'Create your first variable' );
	}

	get variablesSearchInput(): Locator {
		return this.panel.getByPlaceholder( 'Search' );
	}

	get defaultsTagSelector(): Locator {
		return this.panel.locator( '#default-styles-tag-selector' );
	}

	get defaultsSaveButton(): Locator {
		return this.panel.getByRole( 'region', { name: 'Default Styles' } ).getByRole( 'button', { name: 'Save changes' } );
	}

	get classesSaveButton(): Locator {
		return this.panel.getByRole( 'region', { name: 'Classes Manager' } ).getByRole( 'button', { name: 'Save changes' } );
	}

	get headerMenuButton(): Locator {
		return this.panel.getByRole( 'button', { name: 'Design system actions' } );
	}

	get importMenuItem(): Locator {
		return this.page.getByRole( 'menuitem', { name: 'Import' } );
	}

	get exportMenuItem(): Locator {
		return this.page.getByRole( 'menuitem', { name: 'Export' } );
	}

	get importDialog(): Locator {
		return this.page.getByRole( 'dialog', { name: 'Import Design System' } );
	}

	get fileInput(): Locator {
		return this.importDialog.locator( 'input[type="file"]' );
	}

	get uploadedFileRow(): Locator {
		return this.importDialog.getByRole( 'button', { name: 'Remove file' } );
	}

	get keepExistingRadio(): Locator {
		return this.importDialog.getByRole( 'radio', { name: 'Keep existing values' } );
	}

	get replaceExistingRadio(): Locator {
		return this.importDialog.getByRole( 'radio', { name: 'Replace existing values' } );
	}

	get importButton(): Locator {
		return this.importDialog.getByRole( 'button', { name: 'Import', exact: true } );
	}

	get cancelButton(): Locator {
		return this.importDialog.getByRole( 'button', { name: 'Cancel' } );
	}

	get importInProgressNotification(): Locator {
		return this.page.getByRole( 'alert' ).filter( { hasText: 'Import in Progress' } );
	}

	get importSuccessNotification(): Locator {
		return this.page.getByRole( 'alert' ).filter( { hasText: 'Design system imported' } );
	}

	get importFailedNotification(): Locator {
		return this.page.getByRole( 'alert' ).filter( { hasText: 'import failed' } );
	}

	get exportInProgressNotification(): Locator {
		return this.page.getByRole( 'alert' ).filter( { hasText: 'Export in progress' } );
	}

	get exportSuccessNotification(): Locator {
		return this.page.getByRole( 'alert' ).filter( { hasText: 'Design system exported' } );
	}

	get exportFailedNotification(): Locator {
		return this.page.getByRole( 'alert' ).filter( { hasText: 'export failed' } );
	}

	get tryAgainButton(): Locator {
		return this.page.getByRole( 'alert' ).getByRole( 'button', { name: 'Try again' } );
	}

	async openFromToolbar(): Promise< void > {
		const isInToolbar = await this.toolbarButton.isVisible( { timeout: timeouts.longAction } ).catch( () => false );

		if ( isInToolbar ) {
			await this.toolbarButton.click();
		} else {
			await this.page.getByLabel( 'More' ).first().click();
			await this.page.getByRole( 'menuitem', { name: 'Design System', exact: true } ).click();
		}

		await this.dismissUnsavedChangesDialogIfVisible();
		await this.panelHeading.waitFor( { state: 'visible' } );
	}

	async closePanel(): Promise< void > {
		await this.closeButton.click();
		await this.panelHeading.waitFor( { state: 'hidden' } );
	}

	get unsavedChangesDialog(): Locator {
		return this.page.getByRole( 'dialog', { name: 'You have unsaved changes' } );
	}

	async closeFromSidebarRail(): Promise< void > {
		await this.getSidebarRailButton( 'Design System' ).click();
		await this.panelHeading.waitFor( { state: 'hidden' } );
	}

	async switchToDefaultsFromHome(): Promise< void > {
		await this.defaultStylesHomeItem.click();
		await expect( this.defaultsTagSelector ).toBeVisible();
	}

	async switchToVariablesFromHome(): Promise< void > {
		await this.variablesHomeItem.click();
		await this.addVariableButton.waitFor( { state: 'visible' } );
	}

	async switchToClassesFromHome(): Promise< void > {
		await this.classesHomeItem.click();
		await expect( this.classesSaveButton ).toBeVisible();
	}

	async openFromClassManagerButton( editor: EditorPage, elementId: string ): Promise< void > {
		await editor.selectElement( elementId );
		await editor.v4Panel.openTab( 'style' );
		await this.page.getByRole( 'button', { name: 'Class Manager' } ).click();
		await this.dismissUnsavedChangesDialogIfVisible();
		await expect( this.panel.getByRole( 'button', { name: 'Back' } ) ).toBeVisible();
		await expect( this.classesSaveButton ).toBeVisible();
	}

	async dismissUnsavedChangesDialogIfVisible(): Promise< void > {
		const dialog = this.page.getByRole( 'dialog', { name: 'You have unsaved changes' } );
		const saveAndContinue = dialog.getByRole( 'button', { name: 'Save & Continue' } );

		if ( await saveAndContinue.isVisible( { timeout: 2000 } ).catch( () => false ) ) {
			await saveAndContinue.click();
		}
	}

	async openHeaderMenu(): Promise< void > {
		await this.panelHeading.hover();
		await this.headerMenuButton.evaluate( ( button ) => ( button as HTMLButtonElement ).click() );
		await this.importMenuItem.waitFor( { state: 'visible', timeout: timeouts.longAction } );
	}

	async openImportDialog(): Promise< void > {
		await this.openHeaderMenu();
		await this.importMenuItem.click();
		await this.importDialog.waitFor( { state: 'visible' } );
	}

	async startExport(): Promise< Download > {
		const downloadPromise = this.page.waitForEvent( 'download' );
		await this.openHeaderMenu();
		await this.exportMenuItem.click();
		return downloadPromise;
	}

	async uploadFile( filePath: string ): Promise< void > {
		const absolutePath = path.isAbsolute( filePath )
			? filePath
			: path.join( __dirname, filePath );

		await this.fileInput.setInputFiles( absolutePath );
	}

	async selectConflictStrategy( strategy: ConflictStrategy ): Promise< void > {
		if ( 'keep' === strategy ) {
			await this.keepExistingRadio.click();
		} else {
			await this.replaceExistingRadio.click();
		}
	}

	async submitImport(): Promise< void > {
		await this.importButton.click();
	}

	async performImport( filePath: string, strategy: ConflictStrategy ): Promise< void > {
		await this.openImportDialog();
		await this.uploadFile( filePath );
		await this.selectConflictStrategy( strategy );
		await this.submitImport();
	}

	async waitForImportSuccess( timeout = 60_000 ): Promise< void > {
		await this.importSuccessNotification.waitFor( { state: 'visible', timeout } );
	}

	async waitForImportFailure( timeout = 30_000 ): Promise< void > {
		await this.importFailedNotification.waitFor( { state: 'visible', timeout } );
	}

	async waitForExportSuccess( timeout = 60_000 ): Promise< void > {
		await this.exportSuccessNotification.waitFor( { state: 'visible', timeout } );
	}

	async waitForExportFailure( timeout = 30_000 ): Promise< void > {
		await this.exportFailedNotification.waitFor( { state: 'visible', timeout } );
	}

	async removeUploadedFile(): Promise< void > {
		await this.uploadedFileRow.click();
	}

	getClassItem( className: string ): Locator {
		return this.panel
			.getByRole( 'region', { name: 'Classes Manager' } )
			.locator( 'li' )
			.filter( { has: this.page.getByRole( 'button', { name: 'More actions' } ) } )
			.filter( { hasText: className } );
	}

	getVariableItem( variableName: string ): Locator {
		return this.panel.locator( '[data-testid="variable-item"]' ).filter( { hasText: variableName } );
	}
}
