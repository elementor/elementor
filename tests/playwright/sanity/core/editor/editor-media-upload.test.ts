import _path from 'path';
import { expect, type Page } from '@playwright/test';
import { parallelTest as test } from '../../../parallelTest';
import WpAdminPage from '../../../pages/wp-admin-page';
import { wpCli } from '../../../assets/wp-cli';

type Attachment = { get: ( key: string ) => string | number | boolean | undefined };

type MediaFrame = {
	on: ( event: string, callback: () => void ) => void;
	open: () => void;
	state: () => { get: ( key: 'selection' ) => { first: () => Attachment | undefined } };
	uploader: { uploader: { param: ( key: string, value: string ) => void } };
};

declare global {
	interface Window {
		wp: {
			mediaUploadPipeline?: { isSupported: () => boolean };
			media: {
				( options: Record<string, unknown> ): MediaFrame;
				frame?: MediaFrame;
				controller: { Library: new ( options: Record<string, unknown> ) => unknown };
				query: ( args: Record<string, unknown> ) => unknown;
			};
		};
		_wpPluploadSettings: { defaults: { filters: { mime_types: { extensions: string }[] } } };
		_wpMediaUploadPipelineSettings?: unknown;
	}
}

const RESOURCES = _path.resolve( __dirname, '../../../resources' );

type UploadRequests = { classic: number; rest: number; mimes: string[] };

function trackUploadRequests( page: Page ): UploadRequests {
	const requests: UploadRequests = { classic: 0, rest: 0, mimes: [] };

	page.on( 'response', async ( response ) => {
		if ( 'POST' !== response.request().method() ) {
			return;
		}

		const url = new URL( response.url() );
		const route = url.searchParams.get( 'rest_route' ) || url.pathname;
		if ( response.ok() && /\/wp\/v2\/media\/\d+\/finalize$/.test( route ) ) {
			const attachment = await response.json();
			requests.mimes.push( attachment.mime_type );
			return;
		}

		if ( ! url.pathname.endsWith( '/wp-admin/async-upload.php' ) ) {
			return;
		}

		const body = await response.json().catch( () => null );

		if ( body?.success && body.data?.mime ) {
			requests.mimes.push( body.data.mime );
		}
	} );

	page.on( 'request', ( request ) => {
		if ( 'POST' !== request.method() ) {
			return;
		}

		const url = new URL( request.url() );
		const route = url.searchParams.get( 'rest_route' ) || url.pathname;

		if ( url.pathname.endsWith( '/wp-admin/async-upload.php' ) ) {
			requests.classic++;
		} else if ( /\/wp\/v2\/media(\/|$)/.test( route ) ) {
			requests.rest++;
		}
	} );

	return requests;
}

async function expectUploaded( page: Page, requests: UploadRequests, mime: string, clientSide = false ): Promise<void> {
	const errors = page.locator( '.media-modal .upload-error-message' );

	await expect.poll( async () => {
		if ( await errors.count() ) {
			return 'error: ' + ( await errors.allInnerTexts() ).join( ' | ' );
		}

		return requests.mimes.join( ',' ) || 'pending';
	}, { timeout: 60_000 } ).toBe( mime );

	expect( requests.classic > 0, 'used async-upload.php' ).toBe( !clientSide );
	expect( requests.rest > 0, 'used the media REST API' ).toBe( clientSide );
}

async function logEnvironment( page: Page, testInfo: { annotations: { type: string; description: string }[] } ): Promise<void> {
	const env = await page.evaluate( () => ( {
		crossOriginIsolated: window.crossOriginIsolated,
		pipelineSettings: 'undefined' !== typeof window._wpMediaUploadPipelineSettings,
		frameUploadScript: !! document.querySelector( 'script[src*="media-frame-upload"]' ),
	} ) );

	testInfo.annotations.push( { type: 'environment', description: JSON.stringify( env ) } );
}

async function openImageControlUpload( page: Page ): Promise<void> {
	await page.locator( '.elementor-control-image .elementor-control-media__preview' ).first().click();
	await page.locator( '.media-modal #menu-item-upload' ).click();
}

async function openIconControlSvgUpload( page: Page ): Promise<void> {
	const control = page.locator( '.elementor-control-selected_icon .elementor-control-media__preview' ).first();
	await control.hover();
	await page.getByText( 'Upload SVG' ).first().click();
	await page.locator( '.media-modal #menu-item-upload' ).click();
}

test.describe( 'Editor media modal upload routing @media-upload', () => {
	test.beforeAll( async () => {
		await wpCli( 'wp option update elementor_unfiltered_files_upload 1' );
	} );

	test.afterAll( async () => {
		await wpCli( 'wp option update elementor_unfiltered_files_upload ""' );
	} );

	test( 'JPEG uses the client-side uploader when WordPress supports it', async ( { page, apiRequests }, testInfo ) => {
		// Check support outside Elementor so a missing editor opt-in fails this test.
		await page.goto( '/wp-admin/media-new.php' );
		const supportsClientUpload = await page.evaluate( () => !! window.wp?.mediaUploadPipeline?.isSupported() );

		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		await editor.addWidget( { widgetType: 'image' } );
		await logEnvironment( page, testInfo );
		const requests = trackUploadRequests( page );

		await openImageControlUpload( page );
		await page.locator( '.media-modal input[type="file"]' ).setInputFiles( _path.join( RESOURCES, 'mountain-image.jpeg' ) );

		await expectUploaded( page, requests, 'image/jpeg', supportsClientUpload );
	} );

	test( 'SVG uploads through async-upload.php', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		const editor = await wpAdmin.openNewPage();
		await editor.addWidget( { widgetType: 'icon' } );
		await logEnvironment( page, testInfo );
		const requests = trackUploadRequests( page );

		await openIconControlSvgUpload( page );
		await page.locator( '.media-modal input[type="file"]' ).setInputFiles( _path.join( RESOURCES, 'test-svg-wide.svg' ) );

		await expectUploaded( page, requests, 'image/svg+xml' );
	} );

	test( 'JSON uploads through async-upload.php', async ( { page, apiRequests }, testInfo ) => {
		const wpAdmin = new WpAdminPage( page, testInfo, apiRequests );
		await wpAdmin.openNewPage();
		await logEnvironment( page, testInfo );
		const requests = trackUploadRequests( page );

		// Core has no widget with a JSON media control (Lottie lives in Pro), so open
		// the frame the way the media control does for `application/json`
		// (initFrame(), setUploadMimeType() and FilesUploadHandler.setUploadTypeCaller()).
		await page.evaluate( () => {
			const filters = window._wpPluploadSettings.defaults.filters.mime_types[ 0 ];
			const extensions = filters.extensions;
			const frame = window.wp.media( {
				frame: 'post',
				type: 'image',
				multiple: false,
				states: [
					new window.wp.media.controller.Library( {
						title: 'Insert Media',
						library: window.wp.media.query( { type: 'application/json' } ),
						multiple: false,
						date: false,
					} ),
				],
			} );

			frame.on( 'ready', () => {
				filters.extensions = 'json';
			} );
			frame.on( 'close', () => {
				filters.extensions = extensions;
			} );
			frame.open();
			frame.uploader.uploader.param( 'uploadTypeCaller', 'elementor-wp-media-upload' );
		} );
		await page.locator( '.media-modal #menu-item-upload' ).click();
		await page.locator( '.media-modal input[type="file"]' ).setInputFiles( _path.join( RESOURCES, 'lottie-test.json' ) );

		await expectUploaded( page, requests, 'application/json' );
	} );
} );
