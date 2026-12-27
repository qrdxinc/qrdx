# frozen_string_literal: true

require_relative "test_helper"

# The response objects: each has exactly its schema's fields, reads the document's examples, and
# keeps the API's hash.
class ModelsTest < Minitest::Test
  include QrdxTest

  MODELS = QrdxTest::MODEL_SCHEMAS

  # Fields that hold objects but stay Hashes: designs, which the API takes back as they are, and
  # a webhook event's data, whose shape depends on its type.
  HASHES = %w[Code#style Theme#style CommunityItemDetail#style WebhookEvent#data].freeze

  # Deleted is the data of three operations' answers
  DELETED = %w[/codes/{id} /codes/{id}/aliases/{aliasId} /barcodes/{id}].freeze

  def schema_at(pointer)
    QrdxTest.schema_at(pointer)
  end

  def test_each_model_has_exactly_its_schemas_fields
    MODELS.each do |model, pointer|
      assert_equal schema_at(pointer).fetch("properties").keys.sort, model::FIELDS.values.sort, model.name
    end
  end

  def test_every_object_field_is_a_model
    unmodelled = []
    MODELS.each do |model, pointer|
      schema_at(pointer).fetch("properties").each do |key, property|
        property = MockAPI.resolve(property)
        object = property.key?("properties") ||
                 property.fetch("anyOf", []).any? { |option| MockAPI.resolve(option).key?("properties") }
        list = property["type"] == "array" && MockAPI.resolve(property.fetch("items", {})).key?("properties")
        name = "#{model.name.delete_prefix("Qrdx::")}##{key}"
        type = model::TYPES[Qrdx::Model.snake(key).to_sym]
        next if HASHES.include?(name) || !(object || list)

        unmodelled << name if type.nil?
        assert_equal list, type.is_a?(Array), name unless type.nil?
      end
    end

    assert_empty unmodelled
  end

  def test_deleted_has_the_fields_of_every_delete
    fields = DELETED.flat_map do |path|
      verb = MockAPI.document.dig("paths", path, "delete")
      verb.dig("responses", "200", "content", "application/json", "schema", "properties", "data", "properties").keys
    end

    assert_equal fields.uniq.sort, Qrdx::Deleted::FIELDS.values.sort
  end

  def test_designs_and_event_data_stay_hashes
    HASHES.each do |name|
      model, key = name.split("#")

      assert_nil Qrdx.const_get(model)::TYPES[key.to_sym], name
    end
  end

  def test_every_json_example_reads_and_writes_back
    count = 0
    each_success_example do |model, value|
      object = model.from_api(value)
      rebuilt = model.new(**object.to_h)

      assert_equal value, object.raw
      assert_equal value, rebuilt.raw.reject { |key, item| item.nil? && !value.key?(key) }, model.name
      count += 1
    end

    assert_operator count, :>=, 20
  end

  def test_unknown_fields_stay_in_raw
    code = Qrdx::Code.from_api({ "id" => "cm1", "newField" => { "x" => 1 } })

    assert_equal({ "x" => 1 }, code["newField"])
    assert_equal "cm1", code[:id]
    assert_nil code.short_link
  end

  def test_with_keeps_raw_in_step
    code = Qrdx::Code.from_api({ "id" => "cm1", "title" => "A", "newField" => 1 })
    changed = code.with(title: "B", domain: Qrdx::CodeDomain.from_api({ "id" => "d1", "hostname" => "go.example.com",
                                                                        "verified" => true }))

    assert_equal "B", changed.title
    assert_equal "B", changed["title"]
    assert_equal "go.example.com", changed["domain"]["hostname"]
    assert_equal 1, changed["newField"]
    assert_equal "A", code.title
    assert_raises(ArgumentError) { code.with(colour: "red") }
    assert_same code, code.with
  end

  def test_objects_are_frozen_and_compare_by_value
    one = Qrdx::Profile.from_api({ "id" => "u1", "name" => "Ada", "email" => "ada@example.com", "image" => nil })
    two = Qrdx::Profile.from_api({ "id" => "u1", "name" => "Ada", "email" => "ada@example.com", "image" => nil })

    assert_predicate one, :frozen?
    assert_equal one, two
    assert_equal({ id: "u1", name: "Ada", email: "ada@example.com", image: nil }, one.to_h)
  end

  def test_pattern_matching
    code = client.codes.get("cm5code0spring0menu00001")
    matched = case code
              in { short_link: String => link, status: "active" } then link
              end

    assert_equal code.short_link, matched
  end

  def test_answers_are_deeply_frozen
    code = client.codes.get("cm5code0spring0menu00001")

    assert_predicate code.raw, :frozen?
    assert_predicate code.style, :frozen?
  end

  def test_snake_case
    assert_equal "short_link", Qrdx::Model.snake("shortLink")
    assert_equal "location_accuracy_m", Qrdx::Model.snake("locationAccuracyM")
    assert_equal "bar_height_mm", Qrdx::Model.snake("barHeightMm")
    assert_equal "target_url", Qrdx::Model.snake("target_url")
  end

  private

  # The success examples whose bodies are a model (or hold one in data).
  def each_success_example
    by_operation = {
      "getCode" => Qrdx::Code, "updateCode" => Qrdx::Code, "getCodeScans" => Qrdx::ScanAnalytics,
      "getCodeHealth" => Qrdx::HealthReport,
      "addCodeAlias" => Qrdx::PathAlias, "getHook" => Qrdx::Hook, "getProfile" => Qrdx::Profile,
      "getTheme" => Qrdx::Theme, "getBrandKit" => Qrdx::BrandKit, "createBarcode" => Qrdx::Barcode, "getBarcode" => Qrdx::Barcode,
      "updateBarcode" => Qrdx::Barcode, "getCommunityItem" => Qrdx::CommunityItemDetail,
      "deleteCode" => Qrdx::Deleted, "deleteCodeAlias" => Qrdx::Deleted, "deleteBarcode" => Qrdx::Deleted
    }
    whole = {
      "createHook" => Qrdx::CreatedHook, "subscribeTrigger" => Qrdx::CreatedHook,
      "createConversion" => Qrdx::Conversion, "createArt" => Qrdx::ArtResult
    }
    lists = { "listCodes" => Qrdx::Code, "listBarcodes" => Qrdx::Barcode, "listCommunityItems" => Qrdx::CommunityItem,
              "listHooks" => Qrdx::Hook, "listThemes" => Qrdx::Theme, "listCodeAliases" => Qrdx::PathAlias }
    MockAPI.operations.each do |operation|
      operation.spec.fetch("responses").each do |status, response|
        next unless status.start_with?("2")

        media = MockAPI.resolve(response).dig("content", "application/json") or next
        values = if media.key?("example")
                   [media["example"]]
                 else
                   media.fetch("examples", {}).values.map do |e|
                     MockAPI.resolve(e)["value"]
                   end
                 end
        values.each do |value|
          if by_operation.key?(operation.id) then yield by_operation[operation.id], value.fetch("data")
          elsif whole.key?(operation.id) then yield whole[operation.id], value
          elsif lists.key?(operation.id) then value.fetch("data").each { |item| yield lists[operation.id], item }
          elsif %w[getHookSamples getTriggerSamples].include?(operation.id)
            value.each { |item| yield Qrdx::WebhookEvent, item }
          end
        end
      end
    end
  end
end
