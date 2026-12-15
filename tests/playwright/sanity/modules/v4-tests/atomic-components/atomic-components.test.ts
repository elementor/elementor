import * as path from 'path';
import { BrowserContext, expect, Locator, Page, test } from '@playwright/test';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import EditorSelectors from '../../../../selectors/editor-selectors';
import { timeouts } from '../../../../config/timeouts';
import { DriverFactory } from '../../../../drivers/driver-factory';

import { exitComponentEditMode, openComponentsTab, openCreateComponentFromContextMenu } from './utils/navigation';
import { createOverridableProp, createContentForComponent, uniqueName, createComponent } from './utils/creation';
import {
	expectInstancePanelControlEmpty,
	getInstancePanelControlPlaceholder,
	getInstancePanelPropInput,
	getNavigationItem,
	selectComponentInstance,
} from './utils/selection';
import { getSelectImageButton } from './utils/media';
import { verifyPropsAreOverridable } from './utils/verification';

const V4_HEADING_WRAPPER = '[data-widget_type="e-heading.default"]';
const V4_IMAGE_WRAPPER = '[data-widget_type="e-image.default"]';
const V4_FLEXBOX = 'e-flexbox';
const V4_IMAGE = 'e-image';
const TEST_IMAGE_PATH = path.resolve( __dirname, '../../../../resources/mountain-image.jpeg' );

test.describe( 'Atomic Components @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let editor: EditorPage;
	let context: BrowserContext;
	let page: Page;

	const headingControlLabel = 'Title';

	test.beforeAll( async ( { browser } ) => {
		await DriverFactory.setExperiments( browser, {
			e_atomic_elements: 'active',
		} );

		context = await browser.newContext();
		page = await context.newPage();
		wpAdmin = new WpAdminPage( page );
	} );

	test.afterAll( async ( { browser } ) => {
		await DriverFactory.resetExperiments( browser );
		await context?.close();
	} );

	test.beforeEach( async () => {
		await wpAdmin.openNewPage();
		editor = new EditorPage( page );
	} );

	test( 'should allow converting an atomic container into a component', async () => {
		const componentName = uniqueName( 'Test Component' );
		let flexbox: Locator;

		await test.step( 'Create a flexbox container with a heading widget', async () => {
			const { locator } = await createContentForComponent( editor );
			flexbox = locator;
		} );

		await test.step( 'Right-click on flexbox and create component', async () => {
			await openCreateComponentFromContextMenu( flexbox, page );
		} );

		await test.step( 'Fill component name and create', async () => {
			await createComponent( page, editor, componentName );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Verify component appears in Components tab', async () => {
			await openComponentsTab( editor, page );

			const componentItem = page.locator( EditorSelectors.components.componentsList ).getByText( componentName );
			await expect( componentItem ).toBeVisible();
		} );

		await test.step( 'Verify component can be dropped on canvas', async () => {
			const componentItem = page.locator( EditorSelectors.components.componentsList ).getByText( componentName );
			await componentItem.click();

			const componentWidget = editor.getFrame().locator( EditorSelectors.components.instanceWidget );
			await expect( componentWidget.first() ).toBeVisible();
		} );

		await test.step( 'Verify component renders on frontend', async () => {
			await editor.publishAndViewPage();

			const heading = page.locator( 'h2' ).first();
			await expect( heading ).toBeVisible();
		} );
	} );

	test( 'should allow editing a component instance', async () => {
		const componentName = uniqueName( 'Editable Component' );
		const editedHeadingText = 'Edited Heading Text';
		let flexboxId: string;
		let instanceId: string;

		await test.step( 'Create a component from navigation panel', async () => {
			const { id } = await createContentForComponent( editor );
			flexboxId = id;

			const navigatorItem = await getNavigationItem( page, flexboxId );

			await openCreateComponentFromContextMenu( navigatorItem, page );
			instanceId = await createComponent( page, editor, componentName );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Edit via double-click', async () => {
			const componentInstance = editor.getFrame().locator( EditorSelectors.components.instanceWidget ).first();
			await componentInstance.dblclick();

			const panelHeader = page.locator( EditorSelectors.components.editModeHeader );
			await expect( panelHeader ).toBeVisible( { timeout: timeouts.longAction } );
			await expect( panelHeader ).toContainText( componentName );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Edit via context menu', async () => {
			const componentInstance = editor.getFrame().locator( EditorSelectors.components.instanceWidget ).first();
			await componentInstance.click( { button: 'right', force: true } );
			await page.waitForSelector( EditorSelectors.contextMenu.menu );

			const editMenuItem = page.getByRole( 'menuitem', { name: 'Edit Component' } );
			await expect( editMenuItem ).toBeVisible();
			await editMenuItem.click();

			const panelHeader = page.locator( EditorSelectors.components.editModeHeader );
			await expect( panelHeader ).toBeVisible( { timeout: timeouts.longAction } );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Edit via panel edit button', async () => {
			await selectComponentInstance( editor, instanceId );

			const editButton = page.getByLabel( `Edit ${ componentName }` );
			await expect( editButton ).toBeVisible();
			await editButton.click();

			const panelHeader = page.locator( EditorSelectors.components.editModeHeader );
			await expect( panelHeader ).toBeVisible( { timeout: timeouts.longAction } );
		} );

		await test.step( 'Modify heading', async () => {
			const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await heading.click();
			await editor.v4Panel.selectPanelTab( 'general' );

			const titleInput = editor.v4Panel.getSettingsField( headingControlLabel ).getByRole( 'textbox' ).first();
			await titleInput.clear();
			await titleInput.fill( editedHeadingText );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Verify component renders correctly on canvas after exit edit mode', async () => {
			const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( heading ).toBeVisible();
			await expect( heading ).toHaveText( editedHeadingText );
		} );

		await test.step( 'Verify component renders correctly on frontend after edits', async () => {
			await editor.publishAndViewPage();

			const heading = page.locator( 'h2' ).first();
			await expect( heading ).toBeVisible();
			await expect( heading ).toHaveText( editedHeadingText );
		} );
	} );

	test( 'should allow exposing props and overriding at instance and nested component level', async () => {
		const componentName = uniqueName( 'Props Component' );
		const outerComponentName = uniqueName( 'Outer Component' );

		const propLabel = 'Heading Text';
		const nestedDefaultValue = 'Nested Default';
		const overrideValue = 'Overridden Heading';
		const nestedOverrideValue = 'Nested Override';

		let instanceId: string;
		let outerFlexboxId: string;
		let outerInstanceId: string;
		let originalHeadingValue: string;

		await test.step( 'Create a component with heading', async () => {
			const { locator: flexbox } = await createContentForComponent( editor );

			await openCreateComponentFromContextMenu( flexbox, page );
			instanceId = await createComponent( page, editor, componentName );
		} );

		await test.step( 'Expose heading text prop', async () => {
			const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			originalHeadingValue = await heading.textContent();
			await heading.click();

			await editor.v4Panel.selectPanelTab( 'general' );

			await createOverridableProp( page, propLabel );

			await verifyPropsAreOverridable( {
				page,
				expectedPropsCount: 1,
				props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
			} );
		} );

		await test.step( 'Verify original value is displayed in instance panel', async () => {
			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toContainText( originalHeadingValue );
		} );

		await test.step( 'Verify changing the title still affects the rendered value on canvas', async () => {
			const input = editor.v4Panel.getSettingsField( headingControlLabel ).getByRole( 'textbox' ).first();
			await input.fill( nestedDefaultValue );

			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toContainText( nestedDefaultValue );
		} );

		await test.step( 'Exit edit mode and select component instance', async () => {
			await exitComponentEditMode( editor );
		} );

		await test.step( 'Verify component default value is rendered on canvas', async () => {
			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toContainText( nestedDefaultValue );
		} );

		await test.step( 'Verify component default value is rendered on frontend', async () => {
			const pageId = await editor.getPageId();
			await editor.publishAndViewPage();

			const headingText = page.locator( 'h2' ).first();
			await expect( headingText ).toContainText( nestedDefaultValue );

			await page.goto( `/wp-admin/post.php?post=${ pageId }&action=elementor` );
			await page.waitForLoadState( 'load', { timeout: 20000 } );
			await wpAdmin.waitForPanel();
		} );

		await test.step( 'Verify exposed prop appears in instance panel and override it', async () => {
			await selectComponentInstance( editor, instanceId );

			await expectInstancePanelControlEmpty( page, propLabel, true );

			const placeholder = await getInstancePanelControlPlaceholder( page, propLabel );
			expect( placeholder ).toBe( nestedDefaultValue );

			const propControl = await getInstancePanelPropInput( page, propLabel );

			await propControl.clear();
			await propControl.fill( overrideValue );

			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toContainText( overrideValue );
		} );

		await test.step( 'Create outer component wrapping inner component instance', async () => {
			outerFlexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );

			await openComponentsTab( editor, page );

			const componentItem = page.locator( EditorSelectors.components.componentsList ).getByText( componentName );
			await componentItem.click();

			const navigatorItem = await getNavigationItem( page, outerFlexboxId );
			await openCreateComponentFromContextMenu( navigatorItem, page );
			outerInstanceId = await createComponent( page, editor, outerComponentName );

			const backButton = page.locator( EditorSelectors.components.exitEditModeButton );
			await expect( backButton ).toBeVisible( { timeout: timeouts.longAction } );
		} );

		await test.step( 'Expose inner component prop in outer component', async () => {
			const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
			const innerComponentNavItem = navigatorWrapper.locator( '.elementor-navigator__item' ).filter( { hasText: componentName } );
			await innerComponentNavItem.click();

			await createOverridableProp( page, propLabel );

			await verifyPropsAreOverridable( {
				page,
				expectedPropsCount: 1,
				props: [ { originalPropLabel: propLabel, overridablePropLabel: propLabel } ],
			} );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Override nested prop on outer component instance', async () => {
			await selectComponentInstance( editor, outerInstanceId );

			const propControl = await getInstancePanelPropInput( page, propLabel );
			await propControl.clear();
			await propControl.fill( nestedOverrideValue );
		} );

		await test.step( 'Verify nested prop is overridden on canvas', async () => {
			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).last();
			await expect( headingText ).toContainText( nestedOverrideValue );
		} );

		await test.step( 'Verify overrides persist on frontend', async () => {
			await editor.publishAndViewPage();

			const firstHeading = page.locator( 'h2' ).first();
			await expect( firstHeading ).toBeVisible();
			await expect( firstHeading ).toContainText( overrideValue );

			const lastHeading = page.locator( 'h2' ).nth( 1 );
			await expect( lastHeading ).toContainText( nestedOverrideValue, { timeout: timeouts.longAction } );
		} );
	} );

	test( 'should show empty control when override is cleared', async () => {
		const componentName = uniqueName( 'Clear Override' );
		const propLabel = 'Heading Text';
		const originalValue = 'Original Heading';
		const overrideValue = 'Override Value';

		let instanceId: string;

		await test.step( 'Create a component with heading', async () => {
			const { locator: flexbox } = await createContentForComponent( editor );

			await openCreateComponentFromContextMenu( flexbox, page );
			instanceId = await createComponent( page, editor, componentName );
		} );

		await test.step( 'Set heading value and expose the prop', async () => {
			const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await heading.click();

			await editor.v4Panel.selectPanelTab( 'general' );

			const titleInput = editor.v4Panel.getSettingsField( headingControlLabel ).getByRole( 'textbox' ).first();
			await titleInput.clear();
			await titleInput.fill( originalValue );

			await createOverridableProp( page, propLabel );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Select instance and create an override', async () => {
			await selectComponentInstance( editor, instanceId );

			const propControl = await getInstancePanelPropInput( page, propLabel );
			await propControl.fill( overrideValue );

			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toContainText( overrideValue );
		} );

		await test.step( 'Clear the override and verify control shows empty without placeholder', async () => {
			const propControl = await getInstancePanelPropInput( page, propLabel );
			await propControl.clear();

			await expectInstancePanelControlEmpty( page, propLabel, true );

			const placeholder = await getInstancePanelControlPlaceholder( page, propLabel );
			expect( placeholder ).toBeNull();
		} );

		await test.step( 'Verify canvas shows empty heading', async () => {
			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toHaveText( '' );
		} );
	} );

	test( 'should show placeholder only when no override exists', async () => {
		const componentName = uniqueName( 'Placeholder Test' );
		const propLabel = 'Heading Text';
		const originalValue = 'Original';
		const overrideValue = 'Override';

		let instanceId: string;

		await test.step( 'Create component with exposed heading prop', async () => {
			const { locator: flexbox } = await createContentForComponent( editor );

			await openCreateComponentFromContextMenu( flexbox, page );
			instanceId = await createComponent( page, editor, componentName );

			const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await heading.click();

			await editor.v4Panel.selectPanelTab( 'general' );

			const titleInput = editor.v4Panel.getSettingsField( headingControlLabel ).getByRole( 'textbox' ).first();
			await titleInput.clear();
			await titleInput.fill( originalValue );

			await createOverridableProp( page, propLabel );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Verify control is empty with placeholder showing inherited value', async () => {
			await selectComponentInstance( editor, instanceId );

			await expectInstancePanelControlEmpty( page, propLabel, true );

			const placeholder = await getInstancePanelControlPlaceholder( page, propLabel );
			expect( placeholder ).toBe( originalValue );
		} );

		await test.step( 'Type override value and verify no placeholder visible', async () => {
			const propControl = await getInstancePanelPropInput( page, propLabel );
			await propControl.fill( overrideValue );

			await expectInstancePanelControlEmpty( page, propLabel, false );

			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toContainText( overrideValue );
		} );

		await test.step( 'Clear the control and verify empty without placeholder', async () => {
			const propControl = await getInstancePanelPropInput( page, propLabel );
			await propControl.clear();

			await expectInstancePanelControlEmpty( page, propLabel, true );

			const placeholder = await getInstancePanelControlPlaceholder( page, propLabel );
			expect( placeholder ).toBeNull();

			const headingText = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await expect( headingText ).toHaveText( '' );
		} );
	} );

	// Inner component C (heading with an exposed Title) placed in middle component B, with the prop
	// exposed again in B. Leaves the editor inside B's edit mode.
	async function createMiddleComponentExposingInnerProp( innerComponentName: string, middleComponentName: string, propLabel: string, innerValue: string ): Promise<void> {
		await test.step( 'Create inner component C with heading', async () => {
			const { locator: flexbox } = await createContentForComponent( editor );

			await openCreateComponentFromContextMenu( flexbox, page );
			await createComponent( page, editor, innerComponentName );

			const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
			await heading.click();

			await editor.v4Panel.selectPanelTab( 'general' );

			const titleInput = editor.v4Panel.getSettingsField( headingControlLabel ).getByRole( 'textbox' ).first();
			await titleInput.clear();
			await titleInput.fill( innerValue );

			await createOverridableProp( page, propLabel );

			await verifyPropsAreOverridable( {
				page,
				expectedPropsCount: 1,
				props: [ { originalPropLabel: 'Title', overridablePropLabel: propLabel } ],
			} );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Create middle component B wrapping inner component', async () => {
			const middleFlexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );

			await openComponentsTab( editor, page );

			const innerComponentItem = page.locator( EditorSelectors.components.componentsList ).getByText( innerComponentName );
			await innerComponentItem.click();

			const navigatorItem = await getNavigationItem( page, middleFlexboxId );
			await openCreateComponentFromContextMenu( navigatorItem, page );
			await createComponent( page, editor, middleComponentName );
		} );

		await test.step( 'Expose inner component prop in middle component', async () => {
			const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
			const innerComponentNavItem = navigatorWrapper.locator( '.elementor-navigator__item' ).filter( { hasText: innerComponentName } );
			await innerComponentNavItem.click();

			await createOverridableProp( page, propLabel );
		} );
	}

	test( 'should show correct placeholder in nested exposed props', async () => {
		const innerComponentName = uniqueName( 'Inner Component' );
		const middleComponentName = uniqueName( 'Middle Component' );
		const outerComponentName = uniqueName( 'Outer Component' );

		const propLabel = 'Heading Text';
		const innerValue = 'Inner Value';

		let outerFlexboxId: string;
		let outerInstanceId: string;

		await createMiddleComponentExposingInnerProp( innerComponentName, middleComponentName, propLabel, innerValue );
		await exitComponentEditMode( editor );

		await test.step( 'Create outer component A wrapping middle component', async () => {
			outerFlexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );

			await openComponentsTab( editor, page );

			const middleComponentItem = page.locator( EditorSelectors.components.componentsList ).getByText( middleComponentName );
			await middleComponentItem.click();

			const navigatorItem = await getNavigationItem( page, outerFlexboxId );
			await openCreateComponentFromContextMenu( navigatorItem, page );
			outerInstanceId = await createComponent( page, editor, outerComponentName );
		} );

		await test.step( 'Expose middle component prop in outer component', async () => {
			const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
			const middleComponentNavItem = navigatorWrapper.locator( '.elementor-navigator__item' ).filter( { hasText: middleComponentName } );
			await middleComponentNavItem.click();

			await createOverridableProp( page, propLabel );

			await verifyPropsAreOverridable( {
				page,
				expectedPropsCount: 1,
				props: [ { originalPropLabel: propLabel, overridablePropLabel: propLabel } ],
			} );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Select outer instance and verify placeholder shows inner value', async () => {
			await selectComponentInstance( editor, outerInstanceId );

			await expectInstancePanelControlEmpty( page, propLabel, true );

			const placeholder = await getInstancePanelControlPlaceholder( page, propLabel );
			expect( placeholder ).toBe( innerValue );
		} );

		await test.step( 'Edit outer component and set empty override on middle instance', async () => {
			await selectComponentInstance( editor, outerInstanceId );

			const editButton = page.getByLabel( `Edit ${ outerComponentName }` );
			await expect( editButton ).toBeVisible();
			await editButton.click();

			const panelHeader = page.locator( EditorSelectors.components.editModeHeader );
			await expect( panelHeader ).toBeVisible( { timeout: timeouts.longAction } );

			const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
			const middleComponentNavItem = navigatorWrapper.locator( '.elementor-navigator__item' ).filter( { hasText: middleComponentName } );
			await middleComponentNavItem.click();

			const propControl = await getInstancePanelPropInput( page, propLabel );
			await propControl.fill( 'temp' );
			await expect( propControl ).toHaveText( 'temp' );
			await page.keyboard.press( 'ControlOrMeta+A' );
			await page.keyboard.press( 'Backspace' );
			await expect( propControl ).toBeEmpty();

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Verify outer instance placeholder is now empty', async () => {
			await selectComponentInstance( editor, outerInstanceId );

			const placeholder = await getInstancePanelControlPlaceholder( page, propLabel );
			expect( placeholder ).toBeNull();
		} );
	} );

	test( 'should show the inner value as placeholder for an empty override inside a nested component', async () => {
		const propLabel = 'Heading Text';
		const innerValue = 'Inner Value';

		await createMiddleComponentExposingInnerProp( uniqueName( 'Inner Component' ), uniqueName( 'Middle Component' ), propLabel, innerValue );

		await test.step( 'Verify override control is empty and placeholder shows inner value', async () => {
			await expectInstancePanelControlEmpty( page, propLabel, true );

			const placeholder = await getInstancePanelControlPlaceholder( page, propLabel );
			expect( placeholder ).toBe( innerValue );
		} );

		await exitComponentEditMode( editor );
	} );

	test( 'should preserve image URL when only resolution is overridden on instance', async () => {
		const componentName = uniqueName( 'Image Component' );
		const propLabel = 'Image';
		const resolutionOverride = 'thumbnail';

		let instanceId: string;

		await test.step( 'Create a component with an image widget', async () => {
			const flexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );
			await editor.addWidget( V4_IMAGE, flexboxId );

			const navigatorItem = await getNavigationItem( page, flexboxId );
			await openCreateComponentFromContextMenu( navigatorItem, page );
			instanceId = await createComponent( page, editor, componentName );
		} );

		await test.step( 'Select the image widget and upload an image', async () => {
			const imageWidget = editor.getFrame().locator( V4_IMAGE_WRAPPER ).first();
			await imageWidget.click();

			await editor.v4Panel.selectPanelTab( 'general' );

			const selectImageButton = getSelectImageButton( page );
			await selectImageButton.click();

			await page.getByRole( 'tab', { name: 'Upload files' } ).click();
			await page.setInputFiles( 'input[type="file"]', TEST_IMAGE_PATH );
			await page.waitForLoadState( 'networkidle' );

			await page.locator( '.button.media-button' ).click();
		} );

		await test.step( 'Change the resolution and capture the image src', async () => {
			const resolutionSelect = page.locator( '[data-type="settings-field"]' )
				.filter( { hasText: 'Resolution' } )
				.locator( '.MuiInputBase-root' );
			await resolutionSelect.click();

			const largeOption = page.locator( 'li[data-value="large"]' );
			await largeOption.click();
			await largeOption.waitFor( { state: 'detached' } );

			const imageEl = editor.getFrame().locator( `${ V4_IMAGE_WRAPPER } img` ).first();
			await expect( imageEl ).toBeVisible();

			const imageSrc = await imageEl.getAttribute( 'src' );
			expect( imageSrc ).toContain( 'mountain-image' );
		} );

		await test.step( 'Expose the image prop', async () => {
			const imageWidget = editor.getFrame().locator( V4_IMAGE_WRAPPER ).first();
			await imageWidget.click();

			await editor.v4Panel.selectPanelTab( 'general' );

			await createOverridableProp( page, propLabel );

			await exitComponentEditMode( editor );
		} );

		await test.step( 'Select instance and change only the resolution', async () => {
			await selectComponentInstance( editor, instanceId );

			const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
			await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );

			const resolutionSelect = instancePanel.locator( '.MuiInputBase-root' ).first();
			await resolutionSelect.click();

			const thumbnailOption = page.locator( `li[data-value="${ resolutionOverride }"]` );
			await thumbnailOption.click();
			await thumbnailOption.waitFor( { state: 'detached' } );
		} );

		await test.step( 'Verify the image is still rendered on canvas with a valid src', async () => {
			const imageEl = editor.getFrame().locator( `${ V4_IMAGE_WRAPPER } img` ).first();
			await expect( imageEl ).toBeVisible();

			const currentSrc = await imageEl.getAttribute( 'src' );
			expect( currentSrc ).toBeTruthy();
			expect( currentSrc ).toContain( 'mountain-image' );
		} );

		await test.step( 'Verify image persists on frontend', async () => {
			await editor.publishAndViewPage();

			const imageEl = page.locator( 'img.e-image-base' ).first();
			await expect( imageEl ).toBeVisible();

			const frontendSrc = await imageEl.getAttribute( 'src' );
			expect( frontendSrc ).toBeTruthy();
			expect( frontendSrc ).toContain( 'mountain-image' );
		} );
	} );

	test( 'should load local styles used within a component on page', async () => {
		const componentName = uniqueName( 'Styled Component' );
		const backgroundColor = 'rgb(255, 0, 0)';

		await test.step( 'Create a component with styled heading', async () => {
			const { locator: flexbox } = await createContentForComponent( editor );

			const heading = flexbox.locator( V4_HEADING_WRAPPER ).first();
			await heading.click();

			await editor.v4Panel.selectPanelTab( 'style' );
			await openStyleSection( page, 'Background' );
			await setBackgroundColor( page, '#ff0000' );
			await closeStyleSection( page, 'Background' );

			await openCreateComponentFromContextMenu( flexbox, page );
			await createComponent( page, editor, componentName );
		} );

		await test.step( 'Open a new page and add component instance', async () => {
			await wpAdmin.openNewPage();
			editor = new EditorPage( page );

			await openComponentsTab( editor, page );

			const componentItem = page.locator( EditorSelectors.components.componentsList ).getByText( componentName );
			await componentItem.click();

			const componentWidget = editor.getFrame().locator( EditorSelectors.components.instanceWidget );
			await expect( componentWidget.first() ).toBeVisible();
		} );

		await test.step( 'Verify styles are applied in editor canvas', async () => {
			const heading = editor.getFrame().locator( 'h2' ).first();
			await expect( heading ).toBeVisible();
			await expect( heading ).toHaveCSS( 'background-color', backgroundColor );
		} );

		await test.step( 'Publish and verify styles on frontend', async () => {
			await editor.publishAndViewPage();

			const heading = page.locator( 'h2' ).first();
			await expect( heading ).toBeVisible();
			await expect( heading ).toHaveCSS( 'background-color', backgroundColor );
		} );
	} );
} );

async function openStyleSection( page: Page, sectionName: string ): Promise<void> {
	const sectionButton = page.locator( '.MuiButtonBase-root', { hasText: new RegExp( sectionName, 'i' ) } );
	const contentSelector = await sectionButton.getAttribute( 'aria-controls' );
	const isContentVisible = await page.evaluate( ( selector ) => {
		return !! document.getElementById( selector );
	}, contentSelector );

	if ( ! isContentVisible ) {
		await sectionButton.click();
	}

	const showMoreBtn = page.locator( `[aria-label="${ sectionName } section content"] [aria-label="Show more"]` );
	const isShowMoreVisible = await showMoreBtn.isVisible().catch( () => false );
	if ( isShowMoreVisible ) {
		await showMoreBtn.click();
	}
}

async function closeStyleSection( page: Page, sectionName: string ): Promise<void> {
	const sectionButton = page.locator( '.MuiButtonBase-root', { hasText: new RegExp( sectionName, 'i' ) } );
	const contentSelector = await sectionButton.getAttribute( 'aria-controls' );
	const isContentVisible = await page.evaluate( ( selector ) => {
		return !! document.getElementById( selector );
	}, contentSelector );

	if ( isContentVisible ) {
		await sectionButton.click();
	}
}

async function setBackgroundColor( page: Page, color: string ): Promise<void> {
	const sectionContent = page.locator( '[aria-label="Background section content"]' );
	const labelRegex = /^Color$/i;
	const control = sectionContent.locator( 'label', { hasText: labelRegex } ).nth( 0 ).locator( '../../..' );
	const input = control.locator( 'input' );

	await input.clear();
	await input.fill( color );
	await input.blur();
}
