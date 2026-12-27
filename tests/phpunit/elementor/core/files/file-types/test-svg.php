<?php
namespace Elementor\Tests\Phpunit\Elementor\Core\Files\File_Types;

use Elementor\Core\Files\File_Types\Svg;
use Elementor\Plugin;
use ElementorEditorTesting\Elementor_Test_Base;

class Test_Svg extends Elementor_Test_Base {

	/**
	 * Mock Bad String
	 *
	 * This is an SVG that includes an XML comment and PHP code, which should be sanitized off of it.
	 *
	 * @var string
	 */
	public static $mock_bad_svg = '<svg xmlns="http://www.w3.org/2000/svg" height="512pt" viewBox="-34 0 512 512.00205" width="512pt"><!-- this is a test comment --><?php echo \'this is test php code\'; ?><path d="10.308594 6.347656 16.222656 5.023437 26.773438-7.28125 52.929688-16.671875 78.21875-28.09375-2.730468 25.558594-29.007812 60.546875-37.003906 70.675782zm0 0"></path></svg>';

	public static $mock_sanitized_svg = '<svg xmlns="http://www.w3.org/2000/svg" height="512pt" viewBox="-34 0 512 512.00205" width="512pt"><path d="10.308594 6.347656 16.222656 5.023437 26.773438-7.28125 52.929688-16.671875 78.21875-28.09375-2.730468 25.558594-29.007812 60.546875-37.003906 70.675782zm0 0"></path></svg>';

	public function test_get_file_extension() {
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$this->assertEquals( 'svg', $svg_handler->get_file_extension() );
	}

	public function test_get_mime_type() {
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$this->assertEquals( 'image/svg+xml', $svg_handler->get_mime_type() );
	}

	public function test_file_sanitizer_can_run() {
		$classes_exist = class_exists( 'DOMDocument' ) && class_exists( 'SimpleXMLElement' );

		$this->assertEquals( $classes_exist, Svg::file_sanitizer_can_run() );
	}

	public function test_sanitizer() {
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg');

		$this->assertEquals( self::$mock_sanitized_svg, $svg_handler->sanitizer( self::$mock_bad_svg ) );
	}

	/**
	 * @dataProvider invalid_xlink_href_data_provider
	 */
	public function test_sanitize__invalid_xlink_href( $href, $is_valid ) {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><a xmlns:xlink="http://www.w3.org/1999/xlink" xlink:href="' . $href . '" xlink:title="test"><rect width="1000" height="1000" fill="white"></rect></a></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		if ( $is_valid ) {
			$this->assertEquals( $sanitized, $svg_content );
		} else {
			$this->assertEquals( $sanitized, '<svg xmlns="http://www.w3.org/2000/svg"><a xmlns:xlink="http://www.w3.org/1999/xlink" xlink:title="test"><rect width="1000" height="1000" fill="white"></rect></a></svg>' );
		}
	}

	/**
	 * The sanitized SVG is inlined into the page, so it must be safe under HTML parsing.
	 * A CDATA section survives XML round-tripping, but an HTML parser reads its opener as a
	 * bogus comment that swallows the closing tag, turning the rest of the section into live markup.
	 *
	 * @dataProvider cdata_breakout_data_provider
	 */
	public function test_sanitize__does_not_keep_markup_inside_cdata( $svg_content ) {
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$sanitized = $svg_handler->sanitizer( $svg_content );

		$this->assertStringNotContainsString( '<![CDATA[', $sanitized );
		$this->assertStringNotContainsString( '<img', $sanitized );
		$this->assertStringNotContainsString( '<script', $sanitized );
	}

	public function test_sanitize__converts_cdata_to_escaped_text() {
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><desc><![CDATA[Hello <world>]]></desc></svg>';
		$sanitized = $svg_handler->sanitizer( $svg_content );

		$this->assertStringNotContainsString( '<![CDATA[', $sanitized );
		$this->assertStringContainsString( 'Hello world', $sanitized );
	}

	public function cdata_breakout_data_provider() {
		return [
			'desc' => [ '<svg xmlns="http://www.w3.org/2000/svg" width="65" height="65"><desc><![CDATA[</desc><img src=x onerror=alert(document.domain)>]]></desc><rect width="10" height="10"/></svg>' ],
			'title' => [ '<svg xmlns="http://www.w3.org/2000/svg" width="65" height="65"><title><![CDATA[</title><img src=x onerror=alert(document.domain)>]]></title><rect width="10" height="10"/></svg>' ],
			'foreignObject' => [ '<svg xmlns="http://www.w3.org/2000/svg" width="65" height="65"><foreignObject><![CDATA[</foreignObject><script>alert(document.domain)</script>]]></foreignObject><rect width="10" height="10"/></svg>' ],
		];
	}

	public function invalid_xlink_href_data_provider() {
		return [
			[ '', true ],
			[ '#fragment', true ],
			[ '/relative', true ],
			[ 'https://google.com', true ],
			[ 'http://google.com', true ],
			[ 'data:image/png,some_base64', true ],
			[ 'data:image/gif,some_base64', true ],
			[ 'data:image/jpg,some_base64', true ],
			[ 'data:image/jpe,some_base64', true ],
			[ 'data:image/pjp,some_base64', true ],
			[ 'data:img/png,some_base64', true ],
			[ 'data:img/gif,some_base64', true ],
			[ 'data:img/jpg,some_base64', true ],
			[ 'data:img/jpe,some_base64', true ],
			[ 'data:img/pjp,some_base64', true ],
			[ 'data:image/svg+xml,some_base64', false ],
			[ 'javascript:alert(1)', false ],
			[ 'javascri&#10;pt:alert(origin)', false ],
		];
	}

	/**
	 * @dataProvider allowed_filter_elements_data_provider
	 */
	public function test_sanitize__keeps_camel_case_elements( $tag_name ) {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><' . $tag_name . '></' . $tag_name . '></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( $svg_content, $sanitized );
	}

	public function allowed_filter_elements_data_provider() {
		return [
			'animateMotion' => [ 'animateMotion' ],
			'animateTransform' => [ 'animateTransform' ],
			'feBlend' => [ 'feBlend' ],
			'feColorMatrix' => [ 'feColorMatrix' ],
			'feComponentTransfer' => [ 'feComponentTransfer' ],
			'feComposite' => [ 'feComposite' ],
			'feConvolveMatrix' => [ 'feConvolveMatrix' ],
			'feDiffuseLighting' => [ 'feDiffuseLighting' ],
			'feDisplacementMap' => [ 'feDisplacementMap' ],
			'feDistantLight' => [ 'feDistantLight' ],
			'feDropShadow' => [ 'feDropShadow' ],
			'feFlood' => [ 'feFlood' ],
			'feFuncA' => [ 'feFuncA' ],
			'feFuncB' => [ 'feFuncB' ],
			'feFuncG' => [ 'feFuncG' ],
			'feFuncR' => [ 'feFuncR' ],
			'feGaussianBlur' => [ 'feGaussianBlur' ],
			'feImage' => [ 'feImage' ],
			'feMerge' => [ 'feMerge' ],
			'feMergeNode' => [ 'feMergeNode' ],
			'feMorphology' => [ 'feMorphology' ],
			'feOffset' => [ 'feOffset' ],
			'fePointLight' => [ 'fePointLight' ],
			'feSpecularLighting' => [ 'feSpecularLighting' ],
			'feSpotLight' => [ 'feSpotLight' ],
			'feTile' => [ 'feTile' ],
			'feTurbulence' => [ 'feTurbulence' ],
		];
	}

	public function test_sanitize__keeps_camel_case_attributes_on_camel_case_element() {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><filter id="blur"><feGaussianBlur stdDeviation="2"></feGaussianBlur></filter></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( $svg_content, $sanitized );
	}

	/**
	 * @dataProvider unsafe_fe_image_href_data_provider
	 */
	public function test_sanitize__removes_unsafe_href_from_fe_image( $attribute, $value ) {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_open = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">';
		$svg_content = $svg_open . '<filter id="f"><feImage ' . $attribute . '="' . $value . '"></feImage></filter></svg>';
		$expected = $svg_open . '<filter id="f"><feImage></feImage></filter></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( $expected, $sanitized );
	}

	public function unsafe_fe_image_href_data_provider() {
		return [
			'javascript in href' => [ 'href', 'javascript:alert(1)' ],
			'javascript in xlink:href' => [ 'xlink:href', 'javascript:alert(1)' ],
			'html data URI in xlink:href' => [ 'xlink:href', 'data:text/html,x' ],
		];
	}

	/**
	 * @dataProvider plain_href_data_provider
	 */
	public function test_sanitize__validates_plain_href( $href, $is_valid ) {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><a href="' . $href . '"><rect width="10" height="10"></rect></a></svg>';
		$expected = $is_valid
			? $svg_content
			: '<svg xmlns="http://www.w3.org/2000/svg"><a><rect width="10" height="10"></rect></a></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( $expected, $sanitized );
	}

	public function plain_href_data_provider() {
		return [
			'fragment' => [ '#fragment', true ],
			'relative' => [ '/relative', true ],
			'relative file' => [ 'page.html', true ],
			'https' => [ 'https://example.com', true ],
			'http' => [ 'http://example.com', true ],
			'tab split scheme' => [ 'da&#9;ta:text/plain,hello', false ],
			'line feed split scheme' => [ 'da&#10;ta:text/plain,hello', false ],
			'carriage return split scheme' => [ 'da&#13;ta:text/plain,hello', false ],
			'mailto scheme' => [ 'mailto:someone@example.com', true ],
			'tel scheme' => [ 'tel:+15555550100', true ],
		];
	}

	public function test_sanitize__removes_unsafe_href_regardless_of_attribute_case() {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><a HREF="da&#9;ta:text/plain,hello"><rect width="10" height="10"></rect></a></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( '<svg xmlns="http://www.w3.org/2000/svg"><a><rect width="10" height="10"></rect></a></svg>', $sanitized );
	}

	/**
	 * @dataProvider unsafe_animation_target_data_provider
	 */
	public function test_sanitize__removes_animation_values_for_unsafe_targets( $tag_name, $attribute_name, $value_attribute, $value ) {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_open = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" xmlns:alias="http://www.w3.org/1999/xlink">';
		$svg_content = $svg_open . '<a><' . $tag_name . ' attributeName="' . $attribute_name . '" ' . $value_attribute . '="' . $value . '"></' . $tag_name . '><rect width="10" height="10"></rect></a></svg>';
		$expected = $svg_open . '<a><' . $tag_name . ' attributeName="' . $attribute_name . '"></' . $tag_name . '><rect width="10" height="10"></rect></a></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( $expected, $sanitized );
	}

	public function unsafe_animation_target_data_provider() {
		return [
			'set href values with tab split scheme' => [ 'set', 'href', 'values', 'da&#9;ta:text/plain,hello' ],
			'animate xlink:href values with mixed split scheme' => [ 'animate', 'xlink:href', 'values', 'da&#9;t&#13;a:text/plain,hello' ],
			'animate href values' => [ 'animate', 'href', 'values', '#first;#second' ],
			'animate href by' => [ 'animate', 'href', 'by', '#other' ],
			'uppercase href target' => [ 'animate', 'HREF', 'values', '#first;#second' ],
			'aliased xlink prefix' => [ 'animate', 'alias:href', 'values', '#first;#second' ],
			'event handler target' => [ 'animate', 'onclick', 'values', 'toggle()' ],
			'style target' => [ 'animate', 'style', 'values', 'fill:red;fill:blue' ],
		];
	}

	public function test_sanitize__removes_animation_values_regardless_of_attribute_case() {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><a><ANIMATE ATTRIBUTENAME="href" VALUES="#first;#second"></ANIMATE><rect width="10" height="10"></rect></a></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( '<svg xmlns="http://www.w3.org/2000/svg"><a><ANIMATE ATTRIBUTENAME="href"></ANIMATE><rect width="10" height="10"></rect></a></svg>', $sanitized );
	}

	public function test_sanitize__removes_animation_values_when_attribute_name_is_repeated() {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_open = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100">';
		$svg_close = '</rect></svg>';
		$svg_content = $svg_open . '<animate ATTRIBUTENAME="fill" attributeName="opacity" values="0;1" dur="1s"></animate>' . $svg_close;
		$expected = $svg_open . '<animate ATTRIBUTENAME="fill" attributeName="opacity" dur="1s"></animate>' . $svg_close;

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( $expected, $sanitized );
	}

	/**
	 * @dataProvider safe_animation_data_provider
	 */
	public function test_sanitize__keeps_animation_values_for_safe_targets( $animation ) {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="10" height="10">' . $animation . '</rect></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( $svg_content, $sanitized );
	}

	public function safe_animation_data_provider() {
		return [
			'animate opacity values' => [ '<animate attributeName="opacity" values="0;1" dur="1s"></animate>' ],
			'animate x by' => [ '<animate attributeName="x" by="10" dur="1s"></animate>' ],
			'animate fill values' => [ '<animate attributeName="fill" values="red;blue" dur="1s"></animate>' ],
		];
	}

	public function test_sanitize__removes_unknown_element() {
		// Arrange.
		/** @var Svg $svg_handler */
		$svg_handler = Plugin::$instance->uploads_manager->get_file_type_handlers( 'svg' );

		$svg_content = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100"></rect><blink>alert(1)</blink></svg>';

		// Act.
		$sanitized = $svg_handler->sanitizer( $svg_content );

		// Assert.
		$this->assertEquals( '<svg xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100"></rect></svg>', $sanitized );
	}
}
