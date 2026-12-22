# frozen_string_literal: true

module QrdxTest
  SCHEMAS = "#/components/schemas"

  # Each model and where its schema is in the document.
  MODEL_SCHEMAS = {
    Qrdx::CodeDomain => "#{SCHEMAS}/Code/properties/domain",
    Qrdx::LinkPreview => "#{SCHEMAS}/Code/properties/linkPreview",
    Qrdx::AgeGate => "#{SCHEMAS}/Code/properties/ageGate",
    Qrdx::AgeGateAge => "#{SCHEMAS}/Code/properties/ageGate/anyOf/0/properties/age",
    Qrdx::AgeGateNotice => "#{SCHEMAS}/Code/properties/ageGate/anyOf/0/properties/notice",
    Qrdx::AgeGateCheckbox => "#{SCHEMAS}/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/checkbox",
    Qrdx::AgeGateLeave => "#{SCHEMAS}/Code/properties/ageGate/anyOf/0/properties/notice/anyOf/0/properties/leave",
    Qrdx::Code => "#{SCHEMAS}/Code",
    Qrdx::CodeSummary => "#{SCHEMAS}/CodeSummary",
    Qrdx::Deleted => "#/paths/~1barcodes~1{id}/delete/responses/200/content/application~1json/schema/properties/data",
    Qrdx::ScanSeriesPoint => "#{SCHEMAS}/ScanAnalytics/properties/series/items",
    Qrdx::ScanCount => "#{SCHEMAS}/ScanAnalytics/properties/countries/items",
    Qrdx::ScanCity => "#{SCHEMAS}/ScanAnalytics/properties/cities/items",
    Qrdx::ScanSources => "#{SCHEMAS}/ScanAnalytics/properties/sources",
    Qrdx::LocationPoint => "#{SCHEMAS}/ScanAnalytics/properties/preciseLocations/anyOf/0/properties/points/items",
    Qrdx::PreciseLocations => "#{SCHEMAS}/ScanAnalytics/properties/preciseLocations",
    Qrdx::ScanEvent => "#{SCHEMAS}/ScanAnalytics/properties/events/items",
    Qrdx::ScanAnalytics => "#{SCHEMAS}/ScanAnalytics",
    Qrdx::HealthIssueCounts => "#{SCHEMAS}/HealthReport/properties/summary/properties/issues",
    Qrdx::HealthDestinations => "#{SCHEMAS}/HealthReport/properties/summary/properties/destinations",
    Qrdx::HealthSummary => "#{SCHEMAS}/HealthReport/properties/summary",
    Qrdx::HealthIssueDetail => "#{SCHEMAS}/HealthIssue/properties/detail",
    Qrdx::HealthFix => "#{SCHEMAS}/HealthIssue/properties/fix",
    Qrdx::HealthIssue => "#{SCHEMAS}/HealthIssue",
    Qrdx::PausedCode => "#{SCHEMAS}/HealthReport/properties/paused/items",
    Qrdx::HealthReport => "#{SCHEMAS}/HealthReport",
    Qrdx::PathAlias => "#{SCHEMAS}/PathAlias",
    Qrdx::Conversion => "#/paths/~1conversions/post/responses/201/content/application~1json/schema",
    Qrdx::Hook => "#{SCHEMAS}/Hook",
    Qrdx::CreatedHook => "#/paths/~1hooks/post/responses/201/content/application~1json/schema",
    Qrdx::WebhookEvent => "#{SCHEMAS}/WebhookEvent",
    Qrdx::Profile => "#{SCHEMAS}/Profile",
    Qrdx::Theme => "#{SCHEMAS}/Theme",
    Qrdx::BrandKitColors => "#{SCHEMAS}/BrandKit/properties/colors",
    Qrdx::BrandKitLogo => "#{SCHEMAS}/BrandKit/properties/logos/items",
    Qrdx::BrandKit => "#{SCHEMAS}/BrandKit",
    Qrdx::BarcodeOptions => "#{SCHEMAS}/BarcodeOptions",
    Qrdx::Barcode => "#{SCHEMAS}/Barcode",
    Qrdx::CommunityCreator => "#{SCHEMAS}/CommunityItem/properties/creator",
    Qrdx::CommunityItem => "#{SCHEMAS}/CommunityItem",
    Qrdx::CommunityItemDetail => "#{SCHEMAS}/CommunityItemDetail",
    Qrdx::ArtCode => "#{SCHEMAS}/AIArtImage/properties/code",
    Qrdx::ArtImage => "#{SCHEMAS}/AIArtImage",
    Qrdx::ArtCredits => "#{SCHEMAS}/AIArtCredits",
    Qrdx::ArtResult => "#/paths/~1art/post/responses/200/content/application~1json/schema"
  }.freeze

  # The object schema at +pointer+: through $refs, and the object member of an anyOf with null.
  def self.schema_at(pointer)
    node = pointer.delete_prefix("#/").split("/").reduce(MockAPI.document) do |part, key|
      part = MockAPI.resolve(part)
      part.is_a?(Array) ? part.fetch(Integer(key)) : part.fetch(key.gsub("~1", "/").gsub("~0", "~"))
    end
    node = MockAPI.resolve(node)
    return node if node.key?("properties")

    members = node.fetch("anyOf", []).map { |option| MockAPI.resolve(option) }
    members.find { |option| option.key?("properties") } || raise("no object schema at #{pointer}")
  end

  # sig/qrdx/models.rbs, written from the models and their schemas: +rake rbs+ writes it, and
  # test/signature_test.rb fails while the file differs.
  module ModelsRBS
    HEADER = <<~RBS
      # Written by `rake rbs` from lib/qrdx/models.rb and the schemas in apps/app/public/openapi.json.
      module Qrdx
    RBS

    module_function

    def generate
      classes = MODEL_SCHEMAS.map { |model, pointer| model_class(model, QrdxTest.schema_at(pointer)) }
      "#{HEADER}#{classes.join("\n")}end\n"
    end

    def model_class(model, schema)
      name = model.name.delete_prefix("Qrdx::")
      readers = model::FIELDS.map do |field, key|
        type = type_of(schema.fetch("properties").fetch(key), model::TYPES[field])
        type = "#{type}?" unless schema.fetch("required", []).include?(key) || type.end_with?("?") || type == "untyped"
        [field, type]
      end
      args = readers.map { |field, type| "#{field}: #{type}" }.join(", ")
      <<~RBS
        class #{name} < Data
          include Model
          extend Model::ClassMethods

          FIELDS: Hash[Symbol, String]
          TYPES: Hash[Symbol, untyped]

          def self.from_api: (Hash[String, untyped] hash) -> #{name}
          def self.new: (#{args}, ?raw: Hash[String, untyped]?) -> #{name}
          def initialize: (#{args}, ?raw: Hash[String, untyped]?) -> void
          def with: (**untyped changes) -> #{name}

        #{readers.map { |field, type| "  attr_reader #{field}: #{type}" }.join("\n")}
        end
      RBS
        .gsub(/^(?=.)/, "  ")
    end

    # The RBS type of a property; +model+ is the field's model type, if any.
    def type_of(schema, model)
      schema = MockAPI.resolve(schema)
      return model_type(schema, model) if model
      return union_type(schema) if schema.key?("anyOf")

      types = Array(schema["type"])
      base = if types.size == (types.include?("null") ? 2 : 1)
               simple_type(schema, (types - ["null"]).first)
             else
               "untyped"
             end
      types.include?("null") && base != "untyped" ? "#{base}?" : base
    end

    def model_type(schema, model)
      return "Array[#{model.first.name.delete_prefix("Qrdx::")}]" if model.is_a?(Array)

      nullable = schema.fetch("anyOf", []).any? { |option| option["type"] == "null" }
      "#{model.name.delete_prefix("Qrdx::")}#{"?" if nullable}"
    end

    def union_type(schema)
      options = schema.fetch("anyOf").map { |option| MockAPI.resolve(option) }
      nullable = options.any? { |option| option["type"] == "null" }
      rest = options.reject { |option| option["type"] == "null" }.map { |option| type_of(option, nil) }.uniq
      base = rest.size == 1 ? rest.first : "(#{rest.join(" | ")})"
      nullable ? "#{base}?" : base
    end

    def simple_type(schema, type)
      case type
      when "string" then "String"
      when "integer" then "Integer"
      when "number" then "Numeric"
      when "boolean" then "bool"
      when "object" then "Hash[String, untyped]"
      when "array"
        items = MockAPI.resolve(schema.fetch("items", {}))
        "Array[#{items.empty? ? "untyped" : type_of(items, nil)}]"
      else "untyped"
      end
    end
  end
end
