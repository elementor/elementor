import path from 'path';
import { BrowserContext, expect, Page, Locator, test } from '@playwright/test';
import WpAdminPage from '../../../../pages/wp-admin-page';
import EditorPage from '../../../../pages/editor-page';
import EditorSelectors from '../../../../selectors/editor-selectors';
import { DriverFactory } from '../../../../drivers/driver-factory';
import {
	closeComponentPropertiesPanel,
	exitComponentEditMode,
	openComponentPropertiesPanel,
	openCreateComponentFromContextMenu,
} from './utils/navigation';
import { timeouts } from '../../../../config/timeouts';
import {
	createComponent,
	createContentForComponent,
	createOverridableProp,
	uniqueName,
} from './utils/creation';
import {
	cancelDetachDialog,
	clickDetachInPanelHeader,
	closeDetachDialogViaEscape,
	confirmDetachDialog,
	expectDialogContent,
	expectComponentInstanceExists,
	expectInstanceIsRemoved,
	openDetachFromContextMenu,
	verifyInstanceIsDetached,
} from './utils/detach';
import {
	expectInstancePanelControlValue,
	getComponentInstance,
	getInstancePanelPropInput,
	getNavigationItem,
	selectComponentInstance,
} from './utils/selection';
import { getSelectImageButton } from './utils/media';
import { closeStyleSection, openStyleSection, setBackgroundColor, setBorder, setLayout, setSize, setSpacing, setTypography } from './utils/styling';

const V4_HEADING_WRAPPER = '[data-widget_type="e-heading.default"]';
const V4_BUTTON_WRAPPER = '[data-widget_type="e-button.default"]';
const V4_IMAGE_WRAPPER = '[data-widget_type="e-image.default"]';
const V4_FLEXBOX_WRAPPER = '[data-element_type="e-flexbox"]';
const V4_FLEXBOX = 'e-flexbox';
const V4_HEADING = 'e-heading';
const V4_IMAGE = 'e-image';
const V4_BUTTON = 'e-button';
const HEADING_TITLE_LABEL = 'Title';
const BUTTON_TEXT_LABEL = 'Button text';

test.describe( 'Detach Component Instance @v4-tests', () => {
	let wpAdmin: WpAdminPage;
	let editor: EditorPage;
	let context: BrowserContext;
	let page: Page;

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

	test.describe( 'Entry points', () => {
		test( 'Detach from context menu', async () => {
			const componentName = uniqueName( 'Context Menu Detach' );
			const editedHeadingText = 'Detached via context menu';
			let instanceId: string;

			await test.step( 'Create a component', async () => {
				instanceId = await createComponentToDetach( page, editor, componentName );
			} );

			await test.step( 'Detach via context menu', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify instance is detached and editable on canvas + frontend', async () => {
				const instanceLocator = editor.getFrame().locator( `[data-id="${ instanceId }"]` );
				await verifyInstanceIsDetached( {
					editor,
					page,
					instanceLocator,
					sampleEdit: {
						widgetSelector: V4_HEADING_WRAPPER,
						labelOfFieldToEdit: 'Title',
						valueToSet: editedHeadingText,
					},
					verifyOnFrontend: true,
					componentName,
				} );
			} );
		} );

		test( 'Detach from instance editing panel header', async () => {
			const componentName = uniqueName( 'Panel Header Detach' );
			const editedHeadingText = 'Detached via panel header';
			let instanceId: string;

			await test.step( 'Create a component', async () => {
				instanceId = await createComponentToDetach( page, editor, componentName );
			} );

			await test.step( 'Detach via instance editing panel header', async () => {
				await clickDetachInPanelHeader( editor, instanceId );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify instance is detached and editable on canvas', async () => {
				const instanceLocator = editor.getFrame().locator( `[data-id="${ instanceId }"]` );
				await verifyInstanceIsDetached( {
					editor,
					page,
					instanceLocator,
					sampleEdit: {
						widgetSelector: V4_HEADING_WRAPPER,
						labelOfFieldToEdit: 'Title',
						valueToSet: editedHeadingText,
					},
					componentName,
				} );
			} );
		} );
	} );
	test.describe( 'Confirmation dialog', () => {
		test( 'Cancel keeps the instance unchanged', async () => {
			const componentName = uniqueName( 'Cancel Detach' );
			let instanceId: string;

			await test.step( 'Create a component', async () => {
				instanceId = await createComponentToDetach( page, editor, componentName );
			} );

			await test.step( 'Open detach dialog from context menu and cancel', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await cancelDetachDialog( page );
			} );

			await test.step( 'Verify instance is still on canvas', async () => {
				await expectComponentInstanceExists( editor, instanceId );
			} );
		} );

		test( 'Close via Escape keeps the instance unchanged', async () => {
			const componentName = uniqueName( 'Escape Detach' );
			let instanceId: string;

			await test.step( 'Create a component', async () => {
				instanceId = await createComponentToDetach( page, editor, componentName );
			} );

			await test.step( 'Open detach dialog from panel header and dismiss via Escape', async () => {
				await clickDetachInPanelHeader( editor, instanceId );
				await closeDetachDialogViaEscape( page );
			} );

			await test.step( 'Verify instance is still on canvas', async () => {
				await expectComponentInstanceExists( editor, instanceId );
			} );
		} );

		test( 'Dialog renders correct title, body and button labels', async () => {
			const componentName = uniqueName( 'Dialog Content' );
			let instanceId: string;

			await test.step( 'Create a component', async () => {
				instanceId = await createComponentToDetach( page, editor, componentName );
			} );

			await test.step( 'Open detach dialog and assert its content', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await expectDialogContent( page );
			} );

			await test.step( 'Cancel the dialog (cleanup)', async () => {
				await cancelDetachDialog( page );
				await expectComponentInstanceExists( editor, instanceId );
			} );
		} );
	} );

	test.describe( 'Detached element content', () => {
		test( 'Base case: component with no overridable props: content is unchanged after detach', async () => {
			const componentName = uniqueName( 'Base Detach' );
			const headingText = 'Original heading';
			let instanceId: string;

			await test.step( 'Create a component with a known heading text and no exposed props', async () => {
				const { locator: flexbox } = await createContentForComponent( editor );

				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();
				await editor.v4Panel.selectPanelTab( 'general' );
				const titleInput = editor.v4Panel.getSettingsField( HEADING_TITLE_LABEL ).getByRole( 'textbox' ).first();
				await titleInput.click();
				await titleInput.clear();
				await titleInput.fill( headingText );

				await openCreateComponentFromContextMenu( flexbox, page );
				instanceId = await createComponent( page, editor, componentName );
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Verify the instance renders the heading text on canvas pre-detach', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await expect( heading ).toContainText( headingText );
			} );

			await test.step( 'Detach via context menu', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify the detached heading still renders the same text on canvas', async () => {
				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 0 );
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await expect( heading ).toContainText( headingText );
			} );

			await test.step( 'Verify it also renders on the frontend', async () => {
				await editor.publishAndViewPage();
				await expect( page.locator( 'h2' ).first() ).toContainText( headingText );
			} );
		} );

		test( 'Mixed overrides: overridden prop shows override value, others show origin value', async () => {
			const componentName = uniqueName( 'Mixed Overrides' );
			const headingPropLabel = 'Heading Prop';
			const buttonPropLabel = 'Button Prop';
			const originHeadingText = 'Origin Heading';
			const originButtonText = 'Origin Button';
			const overrideHeadingText = 'Overridden Heading';
			let instanceId: string;

			await test.step( 'Create a flexbox with a heading + button and convert it to a component', async () => {
				const flexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );
				await editor.addWidget( V4_HEADING, flexboxId );
				await editor.addWidget( V4_BUTTON, flexboxId );

				const flexbox = editor.getFrame().locator( `[data-id="${ flexboxId }"]` );
				await openCreateComponentFromContextMenu( flexbox, page );
				instanceId = await createComponent( page, editor, componentName );
			} );

			await test.step( 'Set heading and button origin values and expose their props', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				const button = editor.getFrame().locator( V4_BUTTON_WRAPPER ).first();

				await createOverridablePropWithOriginValue( { page, editor, widget: heading, settingsFieldLabel: HEADING_TITLE_LABEL, propLabel: headingPropLabel, originValue: originHeadingText } );
				await createOverridablePropWithOriginValue( { page, editor, widget: button, settingsFieldLabel: BUTTON_TEXT_LABEL, propLabel: buttonPropLabel, originValue: originButtonText } );
			} );

			await test.step( 'Exit component edit mode', async () => {
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Override only the heading prop on the instance', async () => {
				await selectComponentInstance( editor, instanceId );
				const headingControl = await getInstancePanelPropInput( page, headingPropLabel );
				await headingControl.click();
				await headingControl.clear();
				await headingControl.fill( overrideHeadingText );

				// Pre-detach sanity: heading shows the override, button still shows the origin.
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await expect( heading ).toContainText( overrideHeadingText );
				const button = editor.getFrame().locator( V4_BUTTON_WRAPPER ).first();
				await expect( button ).toContainText( originButtonText );
			} );

			await test.step( 'Detach the instance', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify detached heading shows override value, button shows origin value', async () => {
				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 0 );

				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await expect( heading ).toContainText( overrideHeadingText );

				const button = editor.getFrame().locator( V4_BUTTON_WRAPPER ).first();
				await expect( button ).toContainText( originButtonText );
			} );

			await test.step( 'Verify resolved values persist on the frontend', async () => {
				await editor.publishAndViewPage();
				await expect( page.locator( 'h2' ).first() ).toContainText( overrideHeadingText );
				await expect( page.locator( 'button.e-button-base' ).first() ).toContainText( originButtonText );
			} );
		} );

		test( 'Local styles are preserved after detach (e.g. background color)', async () => {
			const componentName = uniqueName( 'Styled Detach' );
			const backgroundColor = 'rgb(255, 0, 0)';
			let instanceId: string;
			let headingLocalClassBeforeDetach: string | null = null;

			await test.step( 'Create a component with a styled heading (red background)', async () => {
				const { locator: flexbox } = await createContentForComponent( editor );

				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();
				await editor.v4Panel.selectPanelTab( 'style' );
				await openStyleSection( page, 'Background' );
				await setBackgroundColor( page, backgroundColor );
				await closeStyleSection( page, 'Background' );

				await openCreateComponentFromContextMenu( flexbox, page );
				instanceId = await createComponent( page, editor, componentName );
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Verify the style is applied on canvas pre-detach and capture class list', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).locator( 'h2' ).first();
				await expect( heading ).toHaveCSS( 'background-color', backgroundColor );
				headingLocalClassBeforeDetach = await heading.getAttribute( 'class' );
			} );

			await test.step( 'Detach the instance', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify the style is still applied, and the local class has been regenerated', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).locator( 'h2' ).first();
				await expect( heading ).toHaveCSS( 'background-color', backgroundColor );

				const headingLocalClassAfterDetach = await heading.getAttribute( 'class' );
				expect( headingLocalClassAfterDetach ).not.toBe( headingLocalClassBeforeDetach );
			} );

			await test.step( 'Verify the style persists on the frontend', async () => {
				await editor.publishAndViewPage();
				const heading = page.locator( 'h2' ).first();
				await expect( heading ).toHaveCSS( 'background-color', backgroundColor );
			} );
		} );

		test( 'Element IDs are regenerated', async () => {
			type ComponentElementsIds = { flexboxId: string, headingId: string, buttonId: string };
			const componentName = uniqueName( 'IDs Regen' );
			let originalIds: ComponentElementsIds | null = null;
			let instanceIds: ComponentElementsIds | null = null;
			let instanceId: string;

			await test.step( 'Create content, capture its original element ids, then convert to a component', async () => {
				const flexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );
				const headingId = await editor.addWidget( V4_HEADING, flexboxId );
				const buttonId = await editor.addWidget( V4_BUTTON, flexboxId );

				originalIds = { flexboxId, headingId, buttonId };

				const flexbox = editor.getFrame().locator( `[data-id="${ flexboxId }"]` );
				await openCreateComponentFromContextMenu( flexbox, page );
				instanceId = await createComponent( page, editor, componentName );
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Capture instance element ids', async () => {
				const instance = getComponentInstance( editor, instanceId );
				const flexboxId = await instance.locator( V4_FLEXBOX_WRAPPER ).first().getAttribute( 'data-id' );
				const headingId = await instance.locator( V4_HEADING_WRAPPER ).first().getAttribute( 'data-id' );
				const buttonId = await instance.locator( V4_BUTTON_WRAPPER ).first().getAttribute( 'data-id' );

				instanceIds = { flexboxId, headingId, buttonId };
			} );

			await test.step( 'Detach the instance', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify the detached element ids are regenerated', async () => {
				const flexboxId = await editor.getFrame().locator( V4_FLEXBOX_WRAPPER ).first().getAttribute( 'data-id' );
				const headingId = await editor.getFrame().locator( V4_HEADING_WRAPPER ).first().getAttribute( 'data-id' );
				const buttonId = await editor.getFrame().locator( V4_BUTTON_WRAPPER ).first().getAttribute( 'data-id' );

				expect( flexboxId ).not.toBe( originalIds?.flexboxId );
				expect( headingId ).not.toBe( originalIds?.headingId );
				expect( buttonId ).not.toBe( originalIds?.buttonId );

				expect( flexboxId ).not.toBe( instanceIds?.flexboxId );
				expect( headingId ).not.toBe( instanceIds?.headingId );
				expect( buttonId ).not.toBe( instanceIds?.buttonId );
			} );
		} );
	} );

	test.describe( 'Nested components', () => {
		test( 'Detach outer instance: nested inner e-component survives with its own overrides intact', async () => {
			const innerComponentName = uniqueName( 'Inner A' );
			const outerComponentName = uniqueName( 'Outer B' );
			const innerPropLabel = 'Inner Heading';
			const innerOriginText = 'Inner Origin';
			const innerOverrideText = 'Inner Override on A';
			let outerInstanceId: string;

			await test.step( 'Create inner component A with an exposed heading prop', async () => {
				await createInnerComponentWithExposedHeading( page, editor, {
					componentName: innerComponentName,
					propLabel: innerPropLabel,
					originValue: innerOriginText,
				} );
			} );

			await test.step( 'Wrap an A instance into a new outer component B (no expose-further)', async () => {
				const componentResult = await wrapInnerInstanceInOuterComponent( page, editor, {
					outerComponentName,
				} );
				outerInstanceId = componentResult.outerInstanceId;

				await exitComponentEditMode( editor );
			} );

			await test.step( `Enter B's edit mode and set value to A's prop`, async () => {
				await enterComponentEditMode( page, editor, outerInstanceId, outerComponentName );
				await selectInnerComponentInsideEditMode( page, innerComponentName );
				const innerPropControl = await getInstancePanelPropInput( page, innerPropLabel );
				await innerPropControl.click();
				await innerPropControl.clear();
				await innerPropControl.fill( innerOverrideText );
			} );

			await test.step( 'Exit B edit mode', async () => {
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Detach the outer B instance', async () => {
				const outerInstance = getComponentInstance( editor, outerInstanceId );
				await openDetachFromContextMenu( outerInstance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify the inner A instance survives as an e-component widget', async () => {
				await expectInstanceIsRemoved( editor, outerInstanceId );

				const remainingInstances = editor.getFrame().locator( EditorSelectors.components.instanceWidget );
				await expect( remainingInstances ).toHaveCount( 1, { timeout: timeouts.longAction } );
				await expect( remainingInstances.locator( V4_HEADING_WRAPPER ).first() ).toContainText( innerOverrideText );
			} );

			await test.step( 'Verify the surviving A instance opens the instance editing panel with its override intact', async () => {
				const remainingInstance = editor
					.getFrame()
					.locator( EditorSelectors.components.instanceWidget )
					.first();
				const survivingInstanceId = await remainingInstance.getAttribute( 'data-id' );
				expect( survivingInstanceId ).toBeTruthy();

				await selectComponentInstance( editor, survivingInstanceId as string );
				await expectInstancePanelControlValue( page, innerPropLabel, innerOverrideText );
			} );

			await test.step( 'Verify the override value persists on the frontend', async () => {
				await editor.publishAndViewPage();
				await expect( page.locator( 'h2' ).first() ).toContainText( innerOverrideText );
			} );
		} );

		test( 'Detach outer instance with exposed-further overrides: inner elements shows the outer override', async () => {
			const innerComponentName = uniqueName( 'Inner A' );
			const outerComponentName = uniqueName( 'Outer B' );
			const innerPropLabel = 'Inner Heading';
			const outerPropLabel = 'Outer Heading';
			const innerOriginText = 'Inner Origin';
			const outerOverrideText = 'Outer B Override';
			let outerInstanceId: string;

			await test.step( 'Create inner component A with an exposed heading prop', async () => {
				await createInnerComponentWithExposedHeading( page, editor, {
					componentName: innerComponentName,
					propLabel: innerPropLabel,
					originValue: innerOriginText,
				} );
			} );

			await test.step( 'Wrap an A instance with outer B and expose-further the inner prop', async () => {
				const componentResult = await wrapInnerInstanceInOuterComponent( page, editor, {
					outerComponentName,
				} );
				outerInstanceId = componentResult.outerInstanceId;

				await selectInnerComponentInsideEditMode( page, innerComponentName );
				await createOverridableProp( page, outerPropLabel );
			} );

			await test.step( 'Exit B edit mode', async () => {
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Set an outer-level override on the B *instance*', async () => {
				await selectComponentInstance( editor, outerInstanceId );
				const outerPropControl = await getInstancePanelPropInput( page, outerPropLabel );
				await outerPropControl.click();
				await outerPropControl.clear();
				await outerPropControl.fill( outerOverrideText );

				// Pre-detach sanity: B's outer-level override is shown on canvas.
				await expect(
					editor.getFrame().locator( V4_HEADING_WRAPPER ).first(),
				).toContainText( outerOverrideText );
			} );

			await test.step( 'Detach the outer B instance', async () => {
				const outerInstance = getComponentInstance( editor, outerInstanceId );
				await openDetachFromContextMenu( outerInstance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify the heading shows the outer override value', async () => {
				await expectInstanceIsRemoved( editor, outerInstanceId );
				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 1 );
				await expect( editor.getFrame().locator( V4_HEADING_WRAPPER ).first() ).toContainText( outerOverrideText );

				const componentAInstance = editor
					.getFrame()
					.locator( EditorSelectors.components.instanceWidget )
					.first();
				const componentAInstanceId = await componentAInstance.getAttribute( 'data-id' );

				await selectComponentInstance( editor, componentAInstanceId as string );
				await expectInstancePanelControlValue( page, innerPropLabel, outerOverrideText );
			} );

			await test.step( 'Verify on the frontend', async () => {
				await editor.publishAndViewPage();
				await expect( page.locator( 'h2' ).first() ).toContainText( outerOverrideText );
			} );
		} );

		test( 'Detach inner A inside B edit mode (no exposed-further): B instance looks identical pre/post', async () => {
			const innerComponentName = uniqueName( 'Inner A' );
			const outerComponentName = uniqueName( 'Outer B' );
			const innerPropLabel = 'Inner Heading';
			const innerOriginText = 'Inner Origin';
			const innerOverrideText = 'Inner Override on A';
			let outerInstanceId: string;

			await test.step( 'Create inner component A with exposed prop', async () => {
				await createInnerComponentWithExposedHeading( page, editor, {
					componentName: innerComponentName,
					propLabel: innerPropLabel,
					originValue: innerOriginText,
				} );
			} );

			await test.step( 'Wrap A in outer B', async () => {
				const componentResult = await wrapInnerInstanceInOuterComponent( page, editor, {
					outerComponentName,
				} );
				outerInstanceId = componentResult.outerInstanceId;

				await exitComponentEditMode( editor );
			} );

			await test.step( 'Override the inner A prop inside B edit mode', async () => {
				await enterComponentEditMode( page, editor, outerInstanceId, outerComponentName );
				await selectInnerComponentInsideEditMode( page, innerComponentName );
				const innerPropControl = await getInstancePanelPropInput( page, innerPropLabel );
				await innerPropControl.click();
				await innerPropControl.clear();
				await innerPropControl.fill( innerOverrideText );
			} );

			let preDetachInnerText: string | null = null;
			await test.step( 'Capture B instance rendered text pre-detach (from inside B edit mode)', async () => {
				preDetachInnerText = await editor
					.getFrame()
					.locator( V4_HEADING_WRAPPER )
					.first()
					.textContent();
				expect( preDetachInnerText ).toBeTruthy();
			} );

			let innerAInstanceId: string | null = null;
			await test.step( 'Detach the inner A instance from inside B edit mode', async () => {
				const innerAInstance = editor.getFrame().locator( EditorSelectors.components.instanceWidget ).nth( 1 );
				innerAInstanceId = await innerAInstance.getAttribute( 'data-id' );
				expect( innerAInstanceId ).toBeTruthy();

				await openDetachFromContextMenu( innerAInstance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify rendered heading text inside B edit mode is unchanged', async () => {
				await expectInstanceIsRemoved( editor, innerAInstanceId as string );

				const postDetachInnerText = await editor
					.getFrame()
					.locator( V4_HEADING_WRAPPER )
					.first()
					.textContent();
				expect( postDetachInnerText ).toBe( preDetachInnerText );
			} );

			await test.step( 'Exit B edit mode and verify the B instance on canvas is unchanged', async () => {
				await editor.getFrame().locator( V4_HEADING_WRAPPER ).first().click();
				await exitComponentEditMode( editor );

				const outerInstance = getComponentInstance( editor, outerInstanceId );
				await expect( outerInstance ).toBeVisible( { timeout: timeouts.longAction } );
				await expect( outerInstance.locator( V4_HEADING_WRAPPER ).first() ).toContainText(
					preDetachInnerText as string,
				);
			} );
		} );

		test( `Detach inner A inside B edit mode (with exposed-further): B's exposed further prop is deleted and B instance falls back to A's origin value`, async () => {
			const innerComponentName = uniqueName( 'Inner A' );
			const outerComponentName = uniqueName( 'Outer B' );
			const innerPropLabel = 'Inner Heading';
			const outerPropLabel = 'Outer Heading';
			const innerOriginText = 'Inner Origin';
			const outerOverrideText = 'Outer B Override';
			let outerInstanceId: string;

			await test.step( 'Create inner component A with exposed prop', async () => {
				await createInnerComponentWithExposedHeading( page, editor, {
					componentName: innerComponentName,
					propLabel: innerPropLabel,
					originValue: innerOriginText,
				} );
			} );

			await test.step( 'Wrap A in outer B and expose-further the inner prop on B', async () => {
				const componentResult = await wrapInnerInstanceInOuterComponent( page, editor, {
					outerComponentName,
				} );
				outerInstanceId = componentResult.outerInstanceId;

				await selectInnerComponentInsideEditMode( page, innerComponentName );
				await createOverridableProp( page, outerPropLabel );
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Set an outer-level override on the B instance', async () => {
				await selectComponentInstance( editor, outerInstanceId );
				const outerPropControl = await getInstancePanelPropInput( page, outerPropLabel );
				await outerPropControl.click();
				await outerPropControl.clear();
				await outerPropControl.fill( outerOverrideText );
				await expect(
					editor.getFrame().locator( V4_HEADING_WRAPPER ).first(),
				).toContainText( outerOverrideText );
			} );

			await test.step( 'Detach the inner A instance from inside B edit mode', async () => {
				await enterComponentEditMode( page, editor, outerInstanceId, outerComponentName );

				const innerAInstance = editor.getFrame().locator( EditorSelectors.components.instanceWidget ).first();
				await openDetachFromContextMenu( innerAInstance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify B component-properties panel no longer lists the exposed-further entry', async () => {
				await editor.getFrame().locator( V4_HEADING_WRAPPER ).first().click();
				await openComponentPropertiesPanel( page );

				const items = page.locator( EditorSelectors.components.componentPropertyItem );
				await expect( items.filter( { hasText: outerPropLabel } ) ).toHaveCount( 0 );

				await closeComponentPropertiesPanel( page );
			} );

			await test.step( 'Exit B edit mode', async () => {
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Verify the B instance editing panel no longer shows the exposed-further prop control', async () => {
				await selectComponentInstance( editor, outerInstanceId );
				const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
				await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );
				await expect( instancePanel.getByText( outerPropLabel, { exact: true } ) ).toHaveCount( 0 );
			} );

			await test.step( 'Verify rendered heading falls back to A\'s origin value', async () => {
				const outerInstance = getComponentInstance( editor, outerInstanceId );
				await expect( outerInstance.locator( V4_HEADING_WRAPPER ).first() ).toContainText( innerOriginText );
			} );
		} );
	} );

	test.describe( 'Frontend persistence', () => {
		test( 'Visually verify that the frontend renders identical content and styles before/after detach (screenshot comparison)', async () => {
			const componentName = uniqueName( 'Frontend Persistence' );
			const originalHeadingText = 'Gary Mint';
			const originalImagePath = path.resolve( __dirname, '../../../../resources/A.jpeg' );
			const originalButtonText = 'View profile';
			const frontendContentSelector = 'main';

			const overrideHeadingText = 'Sara Niels';
			const overrideImagePath = path.resolve( __dirname, '../../../../resources/B.jpeg' );
			let flexboxId: string;
			let instanceId: string;
			let pageId: string;
			let preDetachScreenshot: Buffer | null = null;

			await test.step( 'Create content for component', async () => {
				flexboxId = await editor.addElement( { elType: V4_FLEXBOX }, 'document' );
				await editor.addWidget( V4_IMAGE, flexboxId );
				await editor.addWidget( V4_HEADING, flexboxId );
				await editor.addWidget( V4_BUTTON, flexboxId );

				// Set styles on the flexbox container.
				const flexboxNavigatorItem = await getNavigationItem( page, flexboxId );
				await flexboxNavigatorItem.click();
				await editor.v4Panel.selectPanelTab( 'style' );
				await openStyleSection( page, 'Layout' );
				await setLayout( page, { display: 'flex', flexDirection: 'Column', gap: 20 } );
				await closeStyleSection( page, 'Layout' );
				await openStyleSection( page, 'Spacing' );
				await setSpacing( page, { padding: 30 } );
				await closeStyleSection( page, 'Spacing' );
				await openStyleSection( page, 'Size' );
				await setSize( page, { width: 350 } );
				await closeStyleSection( page, 'Size' );
				await openStyleSection( page, 'Background' );
				await setBackgroundColor( page, 'rgb(217, 224, 33)' );
				await closeStyleSection( page, 'Background' );
				await openStyleSection( page, 'Border' );
				await setBorder( page, { radius: 25 } );
				await closeStyleSection( page, 'Border' );

				// Set heading text and styles.
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();
				await editor.v4Panel.selectPanelTab( 'general' );
				const titleInput = editor.v4Panel
					.getSettingsField( HEADING_TITLE_LABEL )
					.getByRole( 'textbox' )
					.first();
				await titleInput.click();
				await titleInput.clear();
				await titleInput.fill( originalHeadingText );

				await heading.click();
				await editor.v4Panel.selectPanelTab( 'style' );
				await openStyleSection( page, 'Typography' );
				await setTypography( page, { color: 'rgb(0, 0, 0)', fontSize: 40, fontFamily: 'Sora' } );
				await closeStyleSection( page, 'Typography' );

				// Set image source and styles.
				const image = editor.getFrame().locator( V4_IMAGE_WRAPPER ).first();
				await image.click();
				await editor.v4Panel.selectPanelTab( 'general' );

				const selectImageButton = getSelectImageButton( page );
				await selectImageButton.click();
				await page.getByRole( 'tab', { name: 'Upload files' } ).click();
				await page.setInputFiles( 'input[type="file"]', originalImagePath );
				await page.waitForLoadState( 'networkidle' );
				await page.locator( '.button.media-button' ).click();

				await editor.v4Panel.selectPanelTab( 'style' );
				await openStyleSection( page, 'Border' );
				await setBorder( page, { radius: 25 } );
				await closeStyleSection( page, 'Border' );

				// Set button text and styles.
				const button = editor.getFrame().locator( V4_BUTTON_WRAPPER ).first();
				await button.click();
				await editor.v4Panel.selectPanelTab( 'general' );
				const textInput = editor.v4Panel
					.getSettingsField( BUTTON_TEXT_LABEL )
					.getByRole( 'textbox' )
					.first();
				await textInput.click();
				await textInput.clear();
				await textInput.fill( originalButtonText );

				await editor.v4Panel.selectPanelTab( 'style' );
				await openStyleSection( page, 'Spacing' );
				await setSpacing( page, { padding: 20 } );
				await closeStyleSection( page, 'Spacing' );
				await openStyleSection( page, 'Typography' );
				await setTypography( page, { color: '#fff', fontSize: 20, fontFamily: 'Sora' } );
				await closeStyleSection( page, 'Typography' );
				await openStyleSection( page, 'Background' );
				await setBackgroundColor( page, '#000' );
				await closeStyleSection( page, 'Background' );
				await openStyleSection( page, 'Border' );
				await setBorder( page, { radius: 15, width: 1, type: 'solid', color: '#000' } );
				await closeStyleSection( page, 'Border' );
			} );

			await test.step( 'Convert the flexbox into a component and expose props', async () => {
				const flexboxNavigatorItem = await getNavigationItem( page, flexboxId );
				await openCreateComponentFromContextMenu( flexboxNavigatorItem, page );
				instanceId = await createComponent( page, editor, componentName );

				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();
				await editor.v4Panel.selectPanelTab( 'general' );
				await createOverridableProp( page, 'Name' );

				const image = editor.getFrame().locator( V4_IMAGE_WRAPPER ).first();
				await image.click();
				await editor.v4Panel.selectPanelTab( 'general' );
				await createOverridableProp( page, 'Profile Image' );

				const button = editor.getFrame().locator( V4_BUTTON_WRAPPER ).first();
				await button.click();
				await editor.v4Panel.selectPanelTab( 'general' );
				await createOverridableProp( page, 'Button text' );

				await exitComponentEditMode( editor );
			} );

			await test.step( 'Override the heading text and image source', async () => {
				await selectComponentInstance( editor, instanceId );
				const titleInput = page.getByRole( 'textbox' ).first();
				await titleInput.click();
				await titleInput.clear();
				await titleInput.fill( overrideHeadingText );

				const selectOverrideImageButton = getSelectImageButton( page );
				await selectOverrideImageButton.click();
				await page.getByRole( 'tab', { name: 'Upload files' } ).click();
				await page.setInputFiles( 'input[type="file"]', overrideImagePath );
				await page.waitForLoadState( 'networkidle' );
				await page.locator( '.button.media-button' ).click();
			} );

			await test.step( 'Publish, visit the frontend, capture the baseline screenshot', async () => {
				pageId = await editor.getPageId();
				await editor.publishAndViewPage();

				const pageContent = page.locator( frontendContentSelector );

				// Sanity check that the content is rendered before we screenshot.
				await expect( pageContent.locator( 'img' ).first() ).toHaveAttribute( 'src', /B\.jpeg/ );
				await expect( pageContent.locator( 'h2' ).first() ).toContainText( overrideHeadingText );
				await expect( pageContent.locator( 'button.e-button-base' ).first() ).toContainText( originalButtonText );

				await pageContent.scrollIntoViewIfNeeded();
				preDetachScreenshot = await pageContent.screenshot();
				expect( preDetachScreenshot.length ).toBeGreaterThan( 0 );
			} );

			await test.step( 'Return to the editor and detach the instance', async () => {
				await page.goto( `/wp-admin/post.php?post=${ pageId }&action=elementor` );
				await page.waitForLoadState( 'load', { timeout: timeouts.longAction } );
				await wpAdmin.waitForPanel();

				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );

				await expectInstanceIsRemoved( editor, instanceId );
			} );

			await test.step( 'Republish, visit the frontend, capture the post-detach screenshot and compare', async () => {
				await editor.publishAndViewPage();

				const pageContent = page.locator( frontendContentSelector );
				await expect( pageContent.locator( 'img' ).first() ).toHaveAttribute( 'src', /B\.jpeg/, { timeout: timeouts.longAction } );
				await expect( pageContent.locator( 'h2' ).first() ).toContainText( overrideHeadingText );
				await expect( pageContent.locator( 'button.e-button-base' ).first() ).toContainText( originalButtonText );

				await pageContent.scrollIntoViewIfNeeded();
				const postDetachScreenshot = await pageContent.screenshot();
				expect( postDetachScreenshot.length ).toBeGreaterThan( 0 );

				// Byte-equal comparison between pre- and post-detach screenshots.
				expect(
					Buffer.compare( preDetachScreenshot as Buffer, postDetachScreenshot ),
					'Frontend screenshot before and after detach should be byte-equal',
				).toBe( 0 );
			} );
		} );
	} );

	test.describe( 'Undo / Redo', () => {
		test( 'Undo restores the e-component instance with original overrides intact', async () => {
			const componentName = uniqueName( 'Undo Detach' );
			const propLabel = 'Heading Text';
			const originHeadingText = 'Origin Heading';
			const overrideHeadingText = 'Overridden Heading';
			let instanceId: string;

			await test.step( 'Create a component with an exposed heading prop', async () => {
				instanceId = await createInnerComponentWithExposedHeading( page, editor, {
					componentName,
					propLabel,
					originValue: originHeadingText,
				} );
			} );

			await test.step( 'Set an instance-level override on the heading prop', async () => {
				await selectComponentInstance( editor, instanceId );
				const propControl = await getInstancePanelPropInput( page, propLabel );
				await propControl.click();
				await propControl.clear();
				await propControl.fill( overrideHeadingText );
				await expect( editor.getFrame().locator( V4_HEADING_WRAPPER ).first() ).toContainText( overrideHeadingText );
			} );

			await test.step( 'Publish and reload the page', async () => {
				await editor.publishPage();
				await page.reload();
				await wpAdmin.waitForEditorToLoad();
			} );

			await test.step( 'Detach the instance', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Undo the detach', async () => {
				await editor.undo();
			} );

			await test.step( 'Verify the same instance is back as an e-component widget', async () => {
				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 1, {
					timeout: timeouts.longAction,
				} );

				const headingTextAfterUndo = await editor
					.getFrame()
					.locator( V4_HEADING_WRAPPER )
					.first()
					.textContent();
				expect( headingTextAfterUndo ).toContain( overrideHeadingText );
			} );

			await test.step( 'Verify the original override is intact in the instance editing panel', async () => {
				await selectComponentInstance( editor, instanceId );
				await expectInstancePanelControlValue( page, propLabel, overrideHeadingText );
			} );
		} );

		test( 'Redo re-detaches instance', async () => {
			const componentName = uniqueName( 'Redo Detach' );
			const propLabel = 'Heading Text';
			const originHeadingText = 'Origin Heading';
			const overrideHeadingText = 'Overridden Heading';
			let instanceId: string;
			let detachedHeadingTextAfterFirstDetach: string | null = null;

			await test.step( 'Create a component, set instance override, capture initial state', async () => {
				instanceId = await createInnerComponentWithExposedHeading( page, editor, {
					componentName,
					propLabel,
					originValue: originHeadingText,
				} );

				await selectComponentInstance( editor, instanceId );
				const propControl = await getInstancePanelPropInput( page, propLabel );
				await propControl.click();
				await propControl.clear();
				await propControl.fill( overrideHeadingText );
			} );

			await test.step( 'Publish and reload the page', async () => {
				await editor.publishPage();
				await page.reload();
				await wpAdmin.waitForEditorToLoad();
			} );

			await test.step( 'Detach the instance and capture the rendered heading text', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );

				detachedHeadingTextAfterFirstDetach = await editor
					.getFrame()
					.locator( V4_HEADING_WRAPPER )
					.first()
					.textContent();
				expect( detachedHeadingTextAfterFirstDetach ).toContain( overrideHeadingText );
			} );

			await test.step( 'Undo then redo the detach', async () => {
				await editor.undo();
				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 1, {
					timeout: timeouts.longAction,
				} );

				await editor.redo();
			} );

			await test.step( 'Verify the instance is detached again with identical rendered heading text', async () => {
				await expectInstanceIsRemoved( editor, instanceId );

				const headingAfterRedo = await editor
					.getFrame()
					.locator( V4_HEADING_WRAPPER )
					.first()
					.textContent();
				expect( headingAfterRedo ).toBe( detachedHeadingTextAfterFirstDetach );
			} );
		} );

		test( `Undo of detaching nested A inside B restores B's overridableProps that were exposed further from A`, async () => {
			const innerComponentName = uniqueName( 'Inner A' );
			const outerComponentName = uniqueName( 'Outer B' );
			const innerPropLabel = 'Inner Heading';
			const outerPropLabel = 'Outer Heading';
			const innerOriginText = 'Inner Origin';
			let outerInstanceId: string;
			let outerComponentRootElementId: string;

			await test.step( 'Create inner component A with exposed prop', async () => {
				await createInnerComponentWithExposedHeading( page, editor, {
					componentName: innerComponentName,
					propLabel: innerPropLabel,
					originValue: innerOriginText,
				} );
			} );

			await test.step( 'Wrap A in outer B and expose-further the inner prop on B', async () => {
				const componentResult = await wrapInnerInstanceInOuterComponent( page, editor, {
					outerComponentName,
				} );
				outerInstanceId = componentResult.outerInstanceId;
				outerComponentRootElementId = componentResult.componentRootElementId;

				await selectInnerComponentInsideEditMode( page, innerComponentName );
				await createOverridableProp( page, outerPropLabel );
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Enter B edit mode and detach the inner A instance', async () => {
				await enterComponentEditMode( page, editor, outerInstanceId, outerComponentName );

				const innerAInstance = editor.getFrame().locator( EditorSelectors.components.instanceWidget ).first();
				await openDetachFromContextMenu( innerAInstance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify B\'s component properties panel no longer lists the exposed-further entry', async () => {
				await editor.getFrame().locator( V4_HEADING_WRAPPER ).first().click();
				await openComponentPropertiesPanel( page );

				const items = page.locator( EditorSelectors.components.componentPropertyItem );
				await expect( items.filter( { hasText: outerPropLabel } ) ).toHaveCount( 0 );

				await closeComponentPropertiesPanel( page );
			} );

			await test.step( 'Undo the detach (still inside B edit mode)', async () => {
				await editor.undo();
			} );

			await test.step( 'Verify B\'s component properties panel re-lists the exposed-further entry', async () => {
				const componentRootElementNavigatorItem = await getNavigationItem( page, outerComponentRootElementId );
				await componentRootElementNavigatorItem.click();

				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 2, {
					timeout: timeouts.longAction,
				} );

				await openComponentPropertiesPanel( page );
				const items = page.locator( EditorSelectors.components.componentPropertyItem );
				await expect( items.filter( { hasText: outerPropLabel } ) ).toHaveCount( 1 );
				await closeComponentPropertiesPanel( page );
			} );

			await test.step( 'Exit B edit mode and verify the B instance editing panel shows the prop', async () => {
				await exitComponentEditMode( editor );

				await selectComponentInstance( editor, outerInstanceId );
				const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
				await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );
				await expect( instancePanel.getByText( outerPropLabel, { exact: true } ) ).toHaveCount( 1 );
			} );
		} );

		test( `Redo of detaching nested A inside B re-deletes B's overridableProps that were exposed further from A`, async () => {
			const innerComponentName = uniqueName( 'Inner A' );
			const outerComponentName = uniqueName( 'Outer B' );
			const innerPropLabel = 'Inner Heading';
			const outerPropLabel = 'Outer Heading';
			const innerOriginText = 'Inner Origin';
			let outerInstanceId: string;

			await test.step( 'Create inner component A with exposed prop', async () => {
				await createInnerComponentWithExposedHeading( page, editor, {
					componentName: innerComponentName,
					propLabel: innerPropLabel,
					originValue: innerOriginText,
				} );
			} );

			await test.step( 'Wrap A in outer B and expose-further the inner prop on B', async () => {
				const componentResult = await wrapInnerInstanceInOuterComponent( page, editor, {
					outerComponentName,
				} );
				outerInstanceId = componentResult.outerInstanceId;

				await selectInnerComponentInsideEditMode( page, innerComponentName );
				await createOverridableProp( page, outerPropLabel );
				await exitComponentEditMode( editor );
			} );

			await test.step( 'Enter B edit mode and detach the inner A instance', async () => {
				await enterComponentEditMode( page, editor, outerInstanceId, outerComponentName );

				const innerAInstance = editor.getFrame().locator( EditorSelectors.components.instanceWidget ).first();
				await openDetachFromContextMenu( innerAInstance, page );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify B\'s component properties panel no longer lists the exposed-further entry', async () => {
				await editor.getFrame().locator( V4_HEADING_WRAPPER ).first().click();
				await openComponentPropertiesPanel( page );

				const items = page.locator( EditorSelectors.components.componentPropertyItem );
				await expect( items.filter( { hasText: outerPropLabel } ) ).toHaveCount( 0 );

				await closeComponentPropertiesPanel( page );
			} );

			await test.step( 'Undo and redo the detach', async () => {
				await editor.undo();

				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 2, {
					timeout: timeouts.longAction,
				} );

				await editor.redo();

				await expect( editor.getFrame().locator( EditorSelectors.components.instanceWidget ) ).toHaveCount( 1, {
					timeout: timeouts.longAction,
				} );
			} );

			await test.step( 'Verify B\'s component properties panel no longer lists the entry after redo', async () => {
				await editor.getFrame().locator( V4_HEADING_WRAPPER ).first().click();
				await openComponentPropertiesPanel( page );

				const items = page.locator( EditorSelectors.components.componentPropertyItem );
				await expect( items.filter( { hasText: outerPropLabel } ) ).toHaveCount( 0 );

				await closeComponentPropertiesPanel( page );
			} );

			await test.step( 'Exit B edit mode and verify the B instance editing panel hides the prop again', async () => {
				await exitComponentEditMode( editor );

				await selectComponentInstance( editor, outerInstanceId );
				const instancePanel = page.locator( EditorSelectors.components.instanceEditingPanel );
				await expect( instancePanel ).toBeVisible( { timeout: timeouts.longAction } );
				await expect( instancePanel.getByText( outerPropLabel, { exact: true } ) ).toHaveCount( 0 );
			} );
		} );
	} );

	test.describe( 'Selection & editing panel state after detach', () => {
		test( 'The new top-level detached element gets selected and its instance editing panel gets opened after detach', async () => {
			const componentName = uniqueName( 'Selection Detach' );
			let instanceId: string;

			await test.step( 'Create a component', async () => {
				instanceId = await createComponentToDetach( page, editor, componentName );
			} );

			await test.step( 'Open the instance editing panel by selecting the instance', async () => {
				await selectComponentInstance( editor, instanceId );
				await expect( page.locator( EditorSelectors.components.instanceEditingPanel ) ).toBeVisible( {
					timeout: timeouts.longAction,
				} );
			} );

			await test.step( 'Detach via the panel header', async () => {
				await clickDetachInPanelHeader( editor, instanceId );
				await confirmDetachDialog( page );
			} );

			await test.step( 'Verify the instance editing panel is closed and the standard editor panel is open', async () => {
				await expectInstanceIsRemoved( editor, instanceId );

				await expect( page.locator( EditorSelectors.components.instanceEditingPanel ) ).toBeHidden( {
					timeout: timeouts.longAction,
				} );

				await expect( page.locator( '#elementor-panel', { hasText: 'Edit Flexbox' } ) ).toBeVisible( {
					timeout: timeouts.longAction,
				} );
			} );

			await test.step( 'Verify the root detached element is the selected item in the navigator', async () => {
				const selectedItemTitle = page.locator( EditorSelectors.navigator.selectedItemTitle ).first();
				await expect( selectedItemTitle ).toHaveText( 'Flexbox' );
			} );
		} );

		test( 'The detached element is editable', async () => {
			const componentName = uniqueName( 'Editable After Detach' );
			const newBackgroundColor = 'rgb(0, 128, 0)';
			const newHeadingText = 'Edited After Detach';
			let instanceId: string;

			await test.step( 'Create a component', async () => {
				instanceId = await createComponentToDetach( page, editor, componentName );
			} );

			await test.step( 'Detach via context menu', async () => {
				const instance = getComponentInstance( editor, instanceId );
				await openDetachFromContextMenu( instance, page );
				await confirmDetachDialog( page );

				await expectInstanceIsRemoved( editor, instanceId );
			} );

			await test.step( 'Edit the root detached flexbox: set a background color via the style panel', async () => {
				await editor.v4Panel.selectPanelTab( 'style' );
				await openStyleSection( page, 'Background' );
				await setBackgroundColor( page, newBackgroundColor );
				await closeStyleSection( page, 'Background' );

				const detachedFlexbox = editor.getFrame().locator( V4_FLEXBOX_WRAPPER ).nth( 1 );
				await expect( detachedFlexbox ).toHaveCSS( 'background-color', newBackgroundColor );
			} );

			await test.step( 'Edit the inner heading text by selecting the heading widget', async () => {
				const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
				await heading.click();
				await editor.v4Panel.selectPanelTab( 'general' );

				const titleInput = editor.v4Panel
					.getSettingsField( HEADING_TITLE_LABEL )
					.getByRole( 'textbox' )
					.first();
				await titleInput.click();
				await titleInput.clear();
				await titleInput.fill( newHeadingText );

				await expect( heading ).toContainText( newHeadingText, { timeout: timeouts.longAction } );
			} );

			await test.step( 'Verify both edits persist on the frontend', async () => {
				await editor.publishAndViewPage();

				await expect( page.locator( 'h2' ).first() ).toContainText( newHeadingText );
				await expect( page.locator( 'div[data-element_type="e-flexbox"]' ).nth( 1 ) ).toHaveCSS(
					'background-color',
					newBackgroundColor,
				);
			} );
		} );
	} );
} );

const createComponentToDetach = async ( page: Page, editor: EditorPage, componentName: string ): Promise<string> => {
	const { locator: flexbox } = await createContentForComponent( editor );
	await openCreateComponentFromContextMenu( flexbox, page );
	const instanceId = await createComponent( page, editor, componentName );
	await exitComponentEditMode( editor );

	return instanceId;
};

type CreateOverridablePropWithOriginValueParams = {
	page: Page;
	editor: EditorPage;
	widget: Locator;
	settingsFieldLabel: string;
	originValue: string;
	propLabel: string;
};
const createOverridablePropWithOriginValue = async (
	{
		page,
		editor,
		widget,
		settingsFieldLabel,
		originValue,
		propLabel,
	}: CreateOverridablePropWithOriginValueParams ): Promise< void > => {
	await widget.click();
	await editor.v4Panel.selectPanelTab( 'general' );

	const input = editor.v4Panel
		.getSettingsField( settingsFieldLabel )
		.getByRole( 'textbox' )
		.first();

	await input.click();
	await input.clear();
	await input.fill( originValue );

	await createOverridableProp( page, propLabel );
};
type CreateInnerComponentParams = {
	componentName: string;
	propLabel: string;
	originValue: string;
};
const createInnerComponentWithExposedHeading = async (
	page: Page,
	editor: EditorPage,
	{ componentName, propLabel, originValue }: CreateInnerComponentParams,
): Promise< string > => {
	const { locator: flexbox } = await createContentForComponent( editor );
	await openCreateComponentFromContextMenu( flexbox, page );
	const instanceId = await createComponent( page, editor, componentName );

	const heading = editor.getFrame().locator( V4_HEADING_WRAPPER ).first();
	await createOverridablePropWithOriginValue( {
		page,
		editor,
		widget: heading,
		settingsFieldLabel: HEADING_TITLE_LABEL,
		propLabel,
		originValue,
	} );

	await exitComponentEditMode( editor );
	return instanceId;
};

type WrapInnerInOuterParams = {
	outerComponentName: string;
};
const wrapInnerInstanceInOuterComponent = async (
	page: Page,
	editor: EditorPage,
	{ outerComponentName }: WrapInnerInOuterParams,
): Promise< { outerInstanceId: string, componentRootElementId: string } > => {
	const outerFlexboxId = await editor.getFrame().locator( V4_FLEXBOX_WRAPPER ).first().getAttribute( 'data-id' );
	const outerFlexboxNavigatorItem = await getNavigationItem( page, outerFlexboxId );
	await openCreateComponentFromContextMenu( outerFlexboxNavigatorItem, page );
	const outerInstanceId = await createComponent( page, editor, outerComponentName );

	return { outerInstanceId, componentRootElementId: outerFlexboxId };
};

// Enters edit mode for the component instance via the "Edit ${ componentName }" button
// in the instance editing panel header.
const enterComponentEditMode = async (
	page: Page,
	editor: EditorPage,
	instanceId: string,
	componentName: string,
): Promise<void> => {
	await selectComponentInstance( editor, instanceId );

	const editButton = page.getByLabel( `Edit ${ componentName }` );
	await expect( editButton ).toBeVisible( { timeout: timeouts.longAction } );
	await editButton.click();

	const panelHeader = page.locator( EditorSelectors.components.editModeHeader );
	await expect( panelHeader ).toBeVisible( { timeout: timeouts.longAction } );
};

// Selects the nested inner component instance from the navigator by component name.
// Assumes we're already inside the outer component's edit mode.
const selectInnerComponentInsideEditMode = async ( page: Page, innerComponentName: string ): Promise<void> => {
	const navigatorWrapper = page.locator( EditorSelectors.navigator.wrapper );
	const innerComponentNavItem = navigatorWrapper
		.locator( '.elementor-navigator__item' )
		.filter( { hasText: innerComponentName } );
	await innerComponentNavItem.click();
};

