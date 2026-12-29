"""Build product detail pages from the public range and reviewed bilingual text."""
from pathlib import Path
from collections import Counter
import json,re,html
from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit
ROOT=Path(__file__).resolve().parent.parent
def read(p):return (ROOT/p).read_text()
def write(p,t): (ROOT/p).parent.mkdir(parents=True,exist_ok=True);(ROOT/p).write_text("\n".join(line.rstrip() for line in t.splitlines())+"\n")
E={
'reference':'Listed grade', 'specs':'Technical specification', 'parameter':'Parameter','confirmation':'Product-specific confirmation',
'uses':'Applications & suitability','packing':'Packing & delivery','documents':'Documents & market requirements',
'quote':'Request a quotation','image':'Illustrative product-family image; not a supplier sample or shipment photograph.',
'basis':'Listed grades identify the sourcing range, not guaranteed nutrient minima. N-P-K expresses nitrogen (N), phosphate as P₂O₅ and potassium as K₂O. Guaranteed values, analytical basis and methods are confirmed in the agreed supplier specification.',
'packingText':'Tell us your preferred packing and handling requirements. Available bag weights, big bags or bulk options, marking, minimum order quantity and delivery timing are confirmed with the selected supply source before quotation.',
'docsText':'The document set is agreed for the product and destination: technical data sheet (TDS), safety data sheet (SDS) where applicable, and certificate of analysis (COA) for the actual shipment. Representative analyses are identified as such. Inspection by an independent provider may be coordinated when agreed.',
'complianceText':'Applicable EU and destination-market requirements are assessed for the selected product and supply route. REACH status, CE marking or any other compliance claim is supported by the relevant product documents before it is made.',
'ctaText':'Send the quantity, destination, preferred packing and delivery window. The product and grade will be carried into your enquiry.',
'erpEnquiry':'Euro Agri Trading s.r.o., based in Czechia, accepts sourcing enquiries for rock phosphate powder with 28% P₂O₅. Send your quantity and destination port so we can check availability, particle size and bulk shipping options with suppliers.',
'erpGradesPdf':'Rock phosphate grades (PDF, English)',
'grade':'Grade & declaration','gradeText':'Confirm the exact product identity, nutrient minima and test methods in the supplier TDS. The shipment COA reports results against the agreed limits.',
'phosphorus':'Phosphorus fractions','phosphorusText':'State total, available and water-soluble P₂O₅ separately, including extraction method and reporting basis. These values are not interchangeable.',
'nitrogen':'Nitrogen','nitrogenText':'Confirm total nitrogen and the relevant forms; distinguish nitrate, ammoniacal and urea nitrogen where applicable.',
'potassium':'Potassium','potassiumText':'Confirm the declared K₂O equivalent and its water-soluble fraction. K₂O and elemental potassium are different reporting bases.',
'physical':'Physical properties','physicalText':'Confirm moisture, particle-size distribution and product form. For granules, agree strength and fines limits where needed.',
'metals':'Cadmium & other impurities','metalsText':'Agree limits and test methods for the destination. Distinguish mg/kg of product from mg/kg of P₂O₅, and state the moisture basis.',
'soluble':'Solubility & insolubles','solubleText':'Confirm water solubility, insoluble matter and purity where relevant. State temperature, solution concentration and units for measured properties.',
'chloride':'Chloride','chlorideText':'Request a product-specific chloride limit and analysis when relevant to the application; no absolute chloride-free guarantee is assumed.',
'biuret':'Biuret','biuretText':'Confirm the biuret limit for the intended use in the selected urea specification.',
'acidity':'Acidity & solution pH','acidityText':'Confirm free acidity and solution pH with test concentration and temperature; suitability depends on the intended formulation and equipment.',
'magnesium':'Magnesium & hydration','magnesiumText':'Confirm magnesium as Mg or MgO with the reporting basis explicitly stated. Verify the hexahydrate identity and its nitrogen declaration.',
'trace':'Trace elements','traceText':'Declare each included element, concentration and chemical form. Confirm total, water-soluble and chelated fractions where relevant.',
'chelate':'Chelating agent','chelateText':'Confirm chelating agent, chelated fraction and stability range. For Fe-EDDHA, specify the ortho-ortho isomer fraction; do not infer it from total Fe alone.',
'composition':'Composition','compositionText':'Confirm the complete formulation, ingredient forms and nutrient declaration in the manufacturer specification.',
'identity':'Technical identity','identityText':'The commercial grade is retained. The full technical name and composition must be confirmed by the selected manufacturer before an offer is finalized.',
'use.phosphates':'Phosphate raw materials for fertilizer manufacture and formulation. Direct soil application is assessed only where product reactivity, soil conditions and destination rules support it.',
'use.processed':'Phosphate nutrition and fertilizer blending, matched to the declared nutrient fractions, crop programme and product form. Application method and dose require appropriate agronomic advice.',
'use.nitrogen':'Nitrogen nutrition and compatible fertilizer programmes. Product form, biuret level and handling requirements are matched to the intended use.',
'use.water-soluble':'Fertigation and other soluble-nutrition programmes where the selected product is suitable. Water quality, solution concentration, mixing compatibility and application method must be checked for the intended use.',
'use.micronutrients':'Targeted micronutrient supply or formulation, based on the actual chemical form and concentration. Product selection and application rate depend on the crop, water and soil conditions.'}
A={
'reference':'الدرجة المدرجة','specs':'المواصفات الفنية','parameter':'البند','confirmation':'التأكيد الخاص بالمنتج',
'uses':'الاستخدامات والملاءمة','packing':'التعبئة والتسليم','documents':'المستندات ومتطلبات السوق','quote':'طلب عرض سعر',
'image':'صورة توضيحية لفئة المنتج؛ ليست عينة من مورد أو صورة لشحنة.',
'basis':'الدرجات المدرجة تعرّف نطاق التوريد ولا تمثل حدودًا دنيا مضمونة. تعبر N-P-K عن النيتروجين N والفوسفات كمكافئ P₂O₅ والبوتاسيوم كمكافئ K₂O. تُؤكد القيم المضمونة وأسس التحليل وطرقه في مواصفة المورد المتفق عليها.',
'packingText':'اذكر التعبئة المفضلة ومتطلبات المناولة. تُؤكد أوزان الأكياس وخيارات الأكياس الكبيرة أو الصب والعلامات والحد الأدنى للطلب وموعد التسليم مع مصدر التوريد المحدد قبل العرض.',
'docsText':'تُحدد المستندات بحسب المنتج والوجهة: ورقة المواصفات الفنية ونشرة بيانات السلامة عند انطباقها وشهادة تحليل الشحنة الفعلية. تُميز التحاليل التمثيلية بوضوح. يمكن تنسيق فحص مستقل عند الاتفاق.',
'complianceText':'تُراجع المتطلبات الأوروبية ومتطلبات بلد الوجهة بحسب المنتج ومسار التوريد. يُستند إلى مستندات المنتج لإثبات حالة REACH أو علامة CE أو أي ادعاء امتثال قبل تقديمه.',
'ctaText':'أرسل الكمية والوجهة والتعبئة المفضلة وموعد التسليم. سيُضاف المنتج والدرجة إلى نموذج استفسارك.',
'erpGradesPdf':'درجات الفوسفات الصخري (ملف PDF بالإنجليزية)',
'grade':'الدرجة وإعلان العناصر','gradeText':'تُؤكد هوية المنتج وحدود العناصر وطرق القياس في مواصفة المورد. تعرض شهادة تحليل الشحنة النتائج مقارنة بالحدود المتفق عليها.',
'phosphorus':'صور الفوسفور','phosphorusText':'تُذكر نسب P₂O₅ الكلي والمتاح والذائب في الماء منفصلة، مع طريقة الاستخلاص وأساس التقرير. لا يجوز اعتبار هذه القيم متكافئة.',
'nitrogen':'النيتروجين','nitrogenText':'تُؤكد نسبة النيتروجين الكلي وصوره؛ مع التمييز بين النتراتي والأمونيومي واليوريا عند انطباقها.',
'potassium':'البوتاسيوم','potassiumText':'يُؤكد مكافئ K₂O المعلن والجزء الذائب في الماء. مكافئ أكسيد البوتاسيوم والبوتاسيوم العنصري أساسان مختلفان للتقرير.',
'physical':'الخصائص الفيزيائية','physicalText':'تُؤكد الرطوبة وتوزيع حجم الجسيمات وشكل المنتج. تُحدد متانة الحبيبات وحدود الناعم عند الحاجة.',
'metals':'الكادميوم والشوائب الأخرى','metalsText':'تُحدد الحدود وطرق القياس وفق الوجهة. يُميّز بين ملغم/كغم من المنتج وملغم/كغم من P₂O₅ مع توضيح أساس الرطوبة.',
'soluble':'الذوبان والمواد غير الذائبة','solubleText':'يُؤكد الذوبان في الماء والمواد غير الذائبة والنقاوة عند الحاجة، مع تحديد الحرارة وتركيز المحلول ووحدات القياس.',
'chloride':'الكلوريد','chlorideText':'يُطلب حد الكلوريد وتحليله للمنتج المحدد إذا كان مؤثرًا في الاستخدام، دون افتراض ضمان مطلق للخلو منه.',
'biuret':'البيوريت','biuretText':'يُؤكد حد البيوريت المناسب للاستخدام في مواصفة اليوريا المحددة.',
'acidity':'الحموضة والأس الهيدروجيني','acidityText':'تُؤكد الحموضة الحرة والأس الهيدروجيني مع تركيز المحلول وحرارة القياس؛ وتتوقف الملاءمة على التركيبة والمعدات المستخدمة.',
'magnesium':'المغنيسيوم وماء التبلور','magnesiumText':'تُحدد نسبة المغنيسيوم كعنصر Mg أو مكافئ MgO بوضوح. تُراجع هوية الشكل سداسي الماء ونسبة النيتروجين.',
'trace':'العناصر الصغرى','traceText':'يُعلن كل عنصر وتركيزه وصورته الكيميائية، مع تحديد الأجزاء الكلية والذائبة والمخلّبة عند انطباقها.',
'chelate':'عامل التخليب','chelateText':'يُؤكد عامل التخليب والجزء المخلّب ونطاق الثبات. للحديد EDDHA تُحدد نسبة متماكب أورثو-أورثو، ولا تُستنتج من نسبة الحديد الكلية.',
'composition':'التركيب','compositionText':'تُؤكد التركيبة الكاملة وصور المكونات وإعلان العناصر في مواصفة المصنع.',
'identity':'الهوية الفنية','identityText':'تُحفظ الدرجة التجارية الحالية. يجب تأكيد الاسم الفني الكامل والتركيب من المصنع المحدد قبل إتمام العرض.',
'use.phosphates':'خامات فوسفات لصناعة الأسمدة والتركيبات. يُدرس الاستخدام المباشر في التربة فقط عندما تدعمه تفاعلية المنتج وظروف التربة ومتطلبات الوجهة.',
'use.processed':'تغذية فوسفاتية وخلط أسمدة بحسب صور العناصر المعلنة والبرنامج الزراعي وشكل المنتج. تحتاج طريقة التطبيق والجرعة إلى إرشاد زراعي مناسب.',
'use.nitrogen':'تغذية نيتروجينية وبرامج تسميد متوافقة. يُختار شكل المنتج وحد البيوريت ومتطلبات المناولة بحسب الاستخدام.',
'use.water-soluble':'برامج التسميد عبر الري والتغذية الذائبة عندما يلائمها المنتج المحدد. تُراجع جودة المياه وتركيز المحلول والتوافق عند الخلط وطريقة التطبيق.',
'use.micronutrients':'توفير عناصر صغرى أو إعداد تركيبات بحسب الصورة الكيميائية والتركيز الفعلي. يتوقف اختيار المنتج والجرعة على المحصول والمياه والتربة.'}
E.update({
'rawBasis':'These materials are assessed on request. The source specification must identify the material, composition, analytical basis, test methods and intended use. A chemical name or formula does not establish purity, suitability, registration or current availability.',
'rawComposition':'Identity & composition','rawCompositionText':'Confirm the exact material, mineral or chemical composition, purity and declared analytical basis against the manufacturer specification.',
'calciumMagnesium':'Calcium & magnesium basis','calciumMagnesiumText':'State which components are measured and whether results are reported as elements, oxides or carbonates. Confirm the mineral composition and relevant methods; these reporting bases are not interchangeable.',
'neutralisation':'Agricultural suitability','neutralisationText':'Where agricultural liming use is proposed, confirm the applicable neutralising value, reactivity, fineness and destination requirements. Intended use must be supported by the specific product documentation.',
'acidConcentration':'Acid concentration','acidConcentrationText':'State whether concentration is expressed as H₃PO₄ or P₂O₅ equivalent, and identify the mass basis, density and reference temperature where relevant. Do not treat H₃PO₄ and P₂O₅ percentages as the same value.',
'rawImpurities':'Impurities & destination limits','rawImpuritiesText':'Agree the relevant impurity limits and analytical methods for the intended use and destination. A representative analysis does not replace the actual shipment analysis.',
'liquid':'Physical form & handling','liquidText':'Confirm physical form, density and any relevant handling or storage conditions in the manufacturer technical and safety documentation.',
'compatibility':'Fertilizer compatibility','compatibilityText':'Identify the host fertilizer, formulation, granule properties, process and storage conditions. Compatibility must be reviewed for the specific combination.',
'dose':'Application conditions','doseText':'Treatment rate and application method are specified by the additive manufacturer and validated for the actual process. No universal dosage is assumed.',
'performance':'Performance evidence','performanceText':'Agree measurable caking, dust or handling performance criteria and the trial conditions. Results for one fertilizer or storage environment do not establish performance for another.',
'packingRaw':'Confirm the physical form and compatible packaging or bulk transport arrangement, container size, marking, handling requirements, minimum order and delivery window with the selected source. Liquid and solid materials require product-specific arrangements.',
'use.raw-materials':'Mineral, chemical and formulation inputs are assessed against the buyer’s stated end use. Industrial and agricultural grades are not automatically interchangeable; suitability and any agricultural application require the relevant product documentation and qualified advice.'})
A.update({
'rawBasis':'تُدرس هذه الخامات حسب الطلب. يجب أن تحدد مواصفة المصدر هوية المادة وتركيبها وأساس التحليل وطرق القياس والاستخدام. الاسم أو الصيغة الكيميائية لا يثبتان النقاوة أو الملاءمة أو التسجيل أو التوفر الحالي.',
'rawComposition':'الهوية والتركيب','rawCompositionText':'تُؤكد هوية المادة وتركيبها المعدني أو الكيميائي ونقاوتها وأساس إعلان النتائج وفق مواصفة المصنع.',
'calciumMagnesium':'أساس إعلان الكالسيوم والمغنيسيوم','calciumMagnesiumText':'يُحدد المكوّن المقاس وما إذا كانت النتائج معلنة كعناصر أو أكاسيد أو كربونات، مع تأكيد التركيب المعدني وطرق القياس. هذه الأسس ليست قابلة للاستبدال مباشرة.',
'neutralisation':'الملاءمة للاستخدام الزراعي','neutralisationText':'عند اقتراح الاستخدام لتعديل حموضة التربة، تُؤكد قيمة التعادل والتفاعلية والنعومة ومتطلبات الوجهة المنطبقة. يجب أن تدعم مستندات المنتج المحدد الاستخدام المطلوب.',
'acidConcentration':'تركيز الحمض','acidConcentrationText':'يُحدد ما إذا كان التركيز معبرًا عنه بصيغة H₃PO₄ أو بمكافئ P₂O₅، مع توضيح الأساس الوزني والكثافة ودرجة الحرارة المرجعية عند الحاجة. لا تُعامل النسبتان باعتبارهما قيمة واحدة.',
'rawImpurities':'الشوائب وحدود الوجهة','rawImpuritiesText':'تُتفق حدود الشوائب ذات الصلة وطرق تحليلها بحسب الاستخدام والوجهة. التحليل الاسترشادي لا يحل محل تحليل الشحنة الفعلية.',
'liquid':'الشكل وظروف المناولة','liquidText':'تُؤكد الحالة الفيزيائية والكثافة وظروف المناولة والتخزين ذات الصلة في مستندات المصنع الفنية ومستندات السلامة.',
'compatibility':'التوافق مع السماد','compatibilityText':'يُحدد السماد المستهدف وتركيبته وخصائص حبيباته وظروف التشغيل والتخزين. يُراجع التوافق للتركيبة المحددة.',
'dose':'ظروف الاستخدام','doseText':'يحدد مصنع المادة المضافة معدل المعالجة وطريقة الاستخدام، ويُتحقق من ملاءمتهما للعملية الفعلية. لا نفترض جرعة موحدة لجميع الحالات.',
'performance':'إثبات الأداء','performanceText':'تُتفق معايير قابلة للقياس للتكتل أو الغبار أو المناولة وظروف التجربة. نتائج سماد أو بيئة تخزين معينة لا تثبت الأداء في غيرها.',
'packingRaw':'يُؤكد الشكل الفيزيائي والتعبئة المتوافقة أو ترتيبات النقل السائب وحجم العبوة والعلامات ومتطلبات المناولة والحد الأدنى للطلب والتوقيت مع المصدر المختار. تتطلب المواد السائلة والصلبة ترتيبات خاصة بالمنتج.',
'use.raw-materials':'تُقيَّم الخامات المعدنية والكيميائية ومدخلات التركيبات وفق الاستخدام الذي يحدده المشتري. الدرجات الصناعية والزراعية ليست بدائل تلقائية؛ وتحتاج الملاءمة وأي تطبيق زراعي إلى مستندات المنتج والإرشاد المؤهل.'})
technical_review=json.loads(read('product-technical-review.json'))
E['scientificIdentity']='Scientific & commercial identity'
A['scientificIdentity']='الهوية العلمية والتجارية'
for id,entry in technical_review.items():
 E['identity.'+id]=entry['en']
 A['identity.'+id]=entry['ar']
# Isolate Latin chemical notation and grades inside RTL prose so 0-52-34
# and parenthesised formulae retain their scientific reading order.
technical_token = re.compile(r'[A-Za-z0-9(][A-Za-z0-9₀-₉()%·/+\-]*[A-Za-z0-9₀-₉%)]|[A-Za-z0-9]')
A = {key: technical_token.sub(lambda m: '\u2066'+m.group()+'\u2069', value) for key,value in A.items()}
A['erpEnquiry'] = 'تستقبل شركة \u2066Euro Agri Trading s.r.o.\u2069، ومقرها التشيك، طلبات توريد مسحوق الفوسفات الصخري بتركيز \u206628% P₂O₅\u2069. أرسل الكمية المطلوبة وميناء الوصول لنتحقق مع الموردين من التوفر وحجم الحبيبات وخيارات الشحن السائب.'
E.update({'ctaText':'Your enquiry includes the selected product and any specific grade shown. Please complete the remaining requirements.','use.npk':'Select the nitrogen, phosphorus and potassium balance to suit the crop and soil analysis. Confirm the application rate with an agronomist.'})
A.update({'ctaText':'ينتقل اسم المنتج إلى النموذج مع الدرجة إن كانت محددة. استكمل متطلباتك قبل الإرسال.','use.npk':'تُختار نسب النيتروجين والفوسفور والبوتاسيوم وفق احتياجات المحصول وتحليل التربة. تُحدّد الجرعة بالتشاور مع مهندس زراعي.'})
E.update({'nutrients':'Nutrient symbols','gradeRange':'Grade range'})
A.update({'nutrients':'رموز العناصر الغذائية','gradeRange':'نطاق التركيز'})
for lang,d in [('en',E),('ar',A)]:write('i18n/product-details/'+lang+'.json',json.dumps({**{'detail.'+k:v for k,v in d.items()},'cp.nav':json.loads(read('i18n/commercial-partnerships/'+lang+'.json'))['cp.nav']},ensure_ascii=False,indent=2)+'\n')
# Other language selectors keep existing navigation and product translations;
# retain the localized technical descriptions for each language.
for p in (ROOT/'i18n').glob('*.json'):
 if p.stem not in ['en','ar']:
  detail_path='i18n/product-details/'+p.name
  translated=json.loads(read(detail_path)) if (ROOT/detail_path).exists() else {}
  translated['cp.nav']=json.loads(read('i18n/commercial-partnerships/'+p.name))['cp.nav']
  write(detail_path,json.dumps(translated,ensure_ascii=False,indent=2)+'\n')
def t(k,tag='span',attrs=''):return f'<{tag} data-i18n="detail.{k}" {attrs}>{html.escape(E[k])}</{tag}>'
def product(p,field,tag='span',attrs=''):return f'<{tag} data-i18n="catalogue.product.{p["id"]}.{field}" {attrs}>{html.escape(p[field])}</{tag}>'
base=read('products.html');head=base[:base.index('<body')];header=re.search(r'<header>[\s\S]*?</header>',base)[0]
footer=base[base.index('<div class="footer-legal">'):];footer=re.sub(r'<script src="js/catalogue-products[^>]*></script>','',footer)
params={
'erp':['grade','phosphorus','physical','metals'], 'grp':['grade','phosphorus','physical','metals'], 'grp-s':['composition','phosphorus','physical','metals'], 'low-cadmium':['grade','phosphorus','metals','physical'],
'ssp':['grade','phosphorus','physical','metals'],'ssp19':['grade','phosphorus','physical','metals'],'gsp':['identity','grade','phosphorus','physical','metals'],'dsp':['identity','grade','phosphorus','physical','metals'],
'tsp':['grade','phosphorus','physical','metals'],'dap':['grade','nitrogen','phosphorus','physical','metals'],'map':['grade','nitrogen','phosphorus','physical','metals'],
'urea':['grade','nitrogen','biuret','physical'],'mkp':['grade','phosphorus','potassium','soluble','chloride'], 'up':['grade','nitrogen','phosphorus','soluble','acidity'],
'nop':['grade','nitrogen','potassium','soluble','chloride'],'magnesium':['grade','magnesium','nitrogen','soluble'],
'iron':['grade','trace','chelate','soluble'],'zinc':['grade','trace','chelate','soluble']}
images={'phosphates':'phosphate-rock.webp','processed':'mineral-granules.webp','nitrogen':'urea-production.webp','water-soluble':'soluble-crystals.webp','micronutrients':'micronutrient-lab.webp'}
formula={'mkp':'KH₂PO₄','up':'CO(NH₂)₂ · H₃PO₄','dap':'(NH₄)₂HPO₄','urea':'CO(NH₂)₂','nop':'KNO₃','magnesium':'Mg(NO₃)₂ · 6H₂O'}
formula.update({'dolomite':'CaMg(CO₃)₂','calcium-carbonate':'CaCO₃','phosphoric-acid':'H₃PO₄','potassium-chloride':'KCl'})
params.update({
 'dolomite':['rawComposition','calciumMagnesium','physical','neutralisation','rawImpurities'],
 'calcium-carbonate':['rawComposition','calciumMagnesium','physical','neutralisation','rawImpurities'],
 'phosphoric-acid':['rawComposition','acidConcentration','rawImpurities','liquid'],
 'potassium-chloride':['rawComposition','potassium','chloride','physical','rawImpurities'],
 'fertilizer-additives':['rawComposition','compatibility','dose','performance','liquid']})
cards=json.loads(read('product-range.json'))
name_counts = Counter(p['name'] for p in cards)
base_labels=json.loads(read('i18n/en.json'))
assert {p['id'] for p in cards} == set(technical_review), 'Every product requires a technical identity review'
for p in cards:
 id=p['id'];family=p['family'];path='product-'+id+'.html';url=html.escape(p['url']);name=html.escape(p['name'])
 family_name=html.escape(base_labels['catalogue.family.'+family])
 parts=urlsplit(p['url']);query=dict(parse_qsl(parts.query))
 grade_label = ('nutrients' if id in {'magnesium','boron','copper','manganese','molybdenum'}
                else 'gradeRange' if id=='erp' else 'reference' if 'rfqGrade' in query else 'specs')
 query['rfqRequest']='Product Specification Request'
 specs_url=html.escape(urlunsplit((parts.scheme,parts.netloc,parts.path,urlencode(query),parts.fragment)))
 heading = product(p, 'name', 'h1')
 page_name = name
 if name_counts[p['name']] > 1:
  # The NPK name already includes the trace-element qualifier.
  grade = p['grade'].removesuffix(' + TE') if p['name'].endswith(' + TE') else p['grade']
  grade = html.escape(grade)
  page_name = f'{name} · {grade}'
  heading = f'<h1 data-product-grade-heading>{product(p, "name")} · <bdi dir="ltr">{grade}</bdi></h1>'
 title = page_name + ' | Euro Agri Trading'
 h=re.sub(r'<title>.*?</title>','<title>'+title+'</title>',head,flags=re.S)
 h=re.sub(r'data-i18n-title="[^"]*"','',h);h=re.sub(r'data-i18n-page-root="[^"]*"','data-i18n-page-root="i18n/product-details/"',h)
 if 'data-i18n-page-root' not in h:h=h.replace('<html ','<html data-i18n-page-root="i18n/product-details/" ')
 h=re.sub(r'<link rel="canonical"[^>]+>','<link rel="canonical" href="https://euroagritrading.eu/'+path+'">',h)
 h=re.sub(r'<meta name="description"[^>]+>','<meta name="description" content="'+html.escape(p['name']+' '+p['grade']+'. Product details, specification requirements and quotation requests from Euro Agri Trading.')+'">',h)
 h=re.sub(r'<meta property="og:(title|url|description)"[^>]+>','',h)
 h=re.sub(r'<link rel="alternate"[^>]+>','',h)
 if id == 'erp':
  alternate_paths = [('en', path), ('pl', 'product-erp-pl.html'), ('x-default', path)]
  alternates = '\n'.join(f'  <link rel="alternate" href="https://euroagritrading.eu/{target}" hreflang="{language}" />' for language, target in alternate_paths)
  h = re.sub(r'(<link rel="canonical"[^>]+>)', lambda m: m[1] + '\n' + alternates, h)
 if name_counts[p['name']] > 1 or id == 'erp':
  description = ('Source rock phosphate powder in the 18–34% P₂O₅ range through Euro Agri Trading s.r.o. '
                 'Enquire about 28% P₂O₅, particle size and bulk shipping to your port.'
                 if id == 'erp' else f'{page_name}. {html.escape(p["desc"])}')
  h = re.sub(r'<meta name="description"[^>]+>', f'<meta name="description" content="{description}">', h)
  social = (f'  <meta property="og:title" content="{title}">\n'
            f'  <meta property="og:description" content="{description}">\n'
            f'  <meta property="og:url" content="https://euroagritrading.eu/{path}">')
  h = h.replace('<meta property="og:type" content="website">', '<meta property="og:type" content="website">\n' + social)
  h = re.sub(r'<meta name="twitter:title"[^>]+>', f'<meta name="twitter:title" content="{title}">', h)
  h = re.sub(r'<meta name="twitter:description"[^>]+>', f'<meta name="twitter:description" content="{description}">', h)
 ps=params.get(id,['grade','composition','nitrogen','phosphorus','potassium','trace','soluble'] if id.startswith('npk') else ['grade','composition','trace','soluble'])
 rows='<tr>'+t('scientificIdentity','td')+t('identity.'+id,'td')+'</tr>'
 rows+=''.join('<tr>'+t(k,'td')+t(k+'Text','td')+'</tr>' for k in ps)
 chem=f'<p class="detail-chem" dir="ltr">{formula[id]}</p>' if id in formula else ''
 picture=f'<figure class="detail-image"><img src="img/catalogue/{images[family]}" width="750" height="500" alt="Illustrative fertilizer material" decoding="async">{t("image","figcaption")}</figure>' if family in images else ''
 basis='rawBasis' if family=='raw-materials' else 'basis'
 packing='packingRaw' if family=='raw-materials' else 'packingText'
 cta_text, cta_url = 'ctaText', url
 grade_document = ''
 if id == 'erp':
  cta_text = 'erpEnquiry'
  grade_query = dict(parse_qsl(parts.query))
  grade_query['rfqGrade'] = '28% P₂O₅'
  cta_url = html.escape(parts._replace(query=urlencode(grade_query)).geturl())
  pdf_link = t('erpGradesPdf', 'a', 'href="grades_summary_rock_phosphate_18-30.pdf"')
  grade_document = f'<p>{pdf_link}</p>'
 content=f'''<body class="product-detail-page"><a class="skip-link" href="#main-content">Skip to content</a>{header}<main id="main-content">
<section class="detail-hero"><div class="container"><nav class="detail-crumb" aria-label="Breadcrumb"><a href="products.html" data-i18n="nav.products">Products</a><span>/</span><a href="products.html#{family}" data-i18n="catalogue.family.{family}">{family_name}</a></nav>
<div class="detail-hero-grid"><div><span class="eyebrow" data-i18n="catalogue.family.{family}">{family_name}</span>{heading}{chem}{product(p,'desc','p')}<a class="btn btn-primary" href="{url}"><span data-i18n="catalogue.cta.offer">Request a quote</span></a></div><div class="detail-grade">{t(grade_label)}{product(p,'grade','strong','dir="ltr"')}</div></div></div></section>
{picture}
<div class="container detail-body">{t(basis,'p','class="detail-summary"')}<nav class="detail-nav" aria-label="Product sections"><a href="#specification">{t('specs')}</a><a href="#applications">{t('uses')}</a><a href="#packing">{t('packing')}</a><a href="#documents">{t('documents')}</a></nav>
<section id="specification">{t('specs','h2')}<table class="detail-specs"><thead><tr>{t('parameter','th','scope="col"')}{t('confirmation','th','scope="col"')}</tr></thead><tbody>{rows}</tbody></table></section>
<div class="detail-columns"><section class="detail-panel" id="applications">{t('uses','h2')}{t('use.npk' if id=='npk-granular' else 'use.'+family,'p')}</section><section class="detail-panel" id="packing">{t('packing','h2')}{t(packing,'p')}</section></div>
<section class="detail-documents" id="documents">{t('documents','h2')}{t('docsText','p')}{t('complianceText','p')}{grade_document}<a class="btn btn-outline" data-i18n="catalogue.cta.specs" href="{specs_url}">Request specifications</a></section><section class="detail-cta">{t(cta_text,'p')}<a class="btn btn-primary" href="{cta_url}"><span data-i18n="catalogue.cta.offer">Request a quote</span></a></section></div></main>{footer}'''
 write(path,h+content)
sitemap = read('sitemap.xml')
listed_urls = set(re.findall(r'<loc>([^<]+)</loc>', sitemap))
product_urls = [f'https://euroagritrading.eu/product-{p["id"]}.html' for p in cards]
language_suffixes = tuple(f'-{path.stem}.html' for path in (ROOT / 'i18n').glob('*.json'))
for url in listed_urls.difference(product_urls):
 if url.startswith('https://euroagritrading.eu/product-') and not url.endswith(language_suffixes):
  sitemap = re.sub(r'\s*<url>\s*<loc>' + re.escape(url) + r'</loc>[\s\S]*?</url>', '', sitemap)
new_entries = ''.join(f'<url><loc>{url}</loc></url>\n' for url in product_urls if url not in listed_urls)
write('sitemap.xml', sitemap.replace('</urlset>', new_entries + '</urlset>'))
print('Built',len(cards),'product pages')
